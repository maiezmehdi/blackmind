// Vercel Edge Function: every AI call goes through here, so the keys never
// reach the browser. One key writes, one key draws:
//   GEMINI_TEXT_KEY    text  (else the older name "Gemini")
//   GEMINI_IMAGE_KEY   images (else GEMINI_API_KEY, else the text key)
//   CLOUDFLARE_ACCOUNT_ID + CLOUDFLARE_API_TOKEN   free pictures when Gemini gives none
// One Gemini key can serve for both. YOUTUBE_API_KEY finds videos.
//
// Answers are streamed as server-sent events:
//   {"text":"…"}      a piece of text, as it is written
//   {"image":"data:…"} a picture
//   {"restart":true}  the model broke off: forget the text so far, another one starts over
//   {"error":"…","message":"…","wait":seconds,"all":true when every request should wait}  no_key | no_image | busy | quota | failed
//   {"done":true}
export const config = { runtime: 'edge' };

const env = (name: string): string => (process.env[name] || '').trim();
const textKey = () => env('GEMINI_TEXT_KEY') || env('GEMINI_API_KEY_1') || env('Gemini');
const imageKey = () => env('GEMINI_IMAGE_KEY') || env('GEMINI_API_KEY') || textKey();

const API = 'https://generativelanguage.googleapis.com/v1beta';
type Kind = 'text' | 'image';

// Measured on the free plan: the light models start in under a second and write
// a lesson in 3 to 12 s, where the larger ones take 14 to 50 s and are often
// refused ("high demand"). With a paid key, GEMINI_TEXT_MODEL can name another.
// Google also retires names regularly: if all are gone, ask which models this
// key can use and take the newest.
const known = (kind: Kind): string[] => (kind === 'text'
  ? [env('GEMINI_TEXT_MODEL'), 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-3.6-flash', 'gemini-3.5-flash']
  : [env('GEMINI_IMAGE_MODEL'), 'gemini-3.1-flash-image', 'gemini-2.5-flash-image']).filter(Boolean);
// How long a model may stay silent before the next one is started beside it.
const PATIENCE = 4000;
// A model that never starts, or goes quiet midway, is given up on.
const START = 45000;
const STALL = 10000;
const PATTERN: Record<Kind, RegExp> = {
  text: /^gemini-(\d+(?:\.\d+)?)-flash(-lite)?$/,
  image: /^gemini-(\d+(?:\.\d+)?)-flash(-lite)?-image(?:-preview)?$/,
};
const retired = new Set<string>();
const plain = new Set<string>(); // models that refuse the thinking setting
// Overloaded or used-up models go to the back of the line for a while.
const tired = new Map<string, number>();
const tire = (model: string, seconds: number) => tired.set(model, Date.now() + seconds * 1000);
const isTired = (model: string) => (tired.get(model) || 0) > Date.now();
// No picture quota or credit: do not ask again for every picture.
let imagesOffUntil = 0;
const othersOff = new Map<string, number>();

class AiError extends Error {
  constructor(public code: 'no_key' | 'no_image' | 'busy' | 'quota' | 'failed', message: string, public wait = 0, public all = false) { super(message); }
}

const newest = async (kind: Kind, key: string): Promise<string | null> => {
  const res = await fetch(`${API}/models?pageSize=200`, { headers: { 'x-goog-api-key': key } });
  if (!res.ok) return null;
  const data: any = await res.json();
  return (data.models || [])
    .map((m: any) => String(m.name || '').replace(/^models\//, ''))
    .map((name: string) => ({ name, hit: PATTERN[kind].exec(name) }))
    .filter((x: any) => x.hit && !retired.has(x.name))
    .sort((x: any, y: any) => Number(!!y.hit[2]) - Number(!!x.hit[2]) || Number(y.hit[1]) - Number(x.hit[1]))[0]?.name || null;
};

// Lessons need good writing, not long hidden reasoning: keeping it short is
// the largest single gain in waiting time.
const thinking = (model: string): object => {
  if (plain.has(model)) return {};
  const version = Number(/^gemini-(\d+(?:\.\d+)?)/.exec(model)?.[1] || 0);
  if (version >= 3) return { thinkingConfig: { thinkingLevel: /-lite/.test(model) ? 'minimal' : 'low' } };
  return version >= 2.5 ? { thinkingConfig: { thinkingBudget: 0 } } : {};
};

const refusal = async (res: Response): Promise<AiError> => {
  const raw = await res.text().catch(() => '');
  let message = raw;
  let wait = 0;
  try {
    const e = JSON.parse(raw).error;
    message = e.message || raw;
    const delay = (e.details || []).find((d: any) => d.retryDelay)?.retryDelay;
    if (delay) wait = Math.ceil(parseFloat(delay));
  } catch { /* not JSON */ }
  message = message.slice(0, 300);
  if (res.status === 429) return /limit: ?0\b|PerDay|per day/i.test(raw) ? new AiError('quota', message) : new AiError('busy', message, wait || 10, true);
  if (res.status === 503 || res.status === 500) return new AiError('busy', message, 3);
  if (res.status === 401 || res.status === 403 || /API key/i.test(message)) return new AiError('no_key', message);
  return new AiError('failed', `${res.status} ${message}`);
};

interface Answer { model: string; first: any; events: AsyncGenerator<any> }

// Google's event stream, one object at a time. An overload can also be
// announced here, long after the request was accepted.
async function* read(body: ReadableStream<Uint8Array>): AsyncGenerator<any> {
  const reader = body.pipeThrough(new TextDecoderStream()).getReader();
  let rest = '';
  for (;;) {
    const { done, value } = await reader.read();
    rest += value || '';
    const lines = rest.split(/\r?\n/);
    rest = done ? '' : lines.pop()!;
    for (const line of lines) {
      if (!line.startsWith('data:')) continue;
      const data = JSON.parse(line.slice(5));
      if (data.error) throw new AiError([429, 500, 503].includes(data.error.code) ? 'busy' : 'failed', data.error.message || 'stream error', 2);
      yield data;
    }
    if (done) return;
  }
}
const pieces = (data: any): any[] => (data?.candidates?.[0]?.content?.parts || []).filter((p: any) => !p.thought && (p.text || p.inlineData));
const ending = (data: any): string => data?.candidates?.[0]?.finishReason || data?.promptFeedback?.blockReason || '';

const within = <T,>(ms: number, work: Promise<T>): Promise<T> => {
  let id: ReturnType<typeof setTimeout>;
  return Promise.race([work, new Promise<never>((_, no) => { id = setTimeout(() => no(new AiError('busy', 'the model went quiet', 1)), ms); })]).finally(() => clearTimeout(id));
};

// Opens one model's answer, up to its first real words.
const openAnswer = async (kind: Kind, model: string, key: string, body: (model: string) => object, signal: AbortSignal): Promise<Answer> => {
  for (let i = 0; ; i++) {
    const res = await fetch(`${API}/models/${model}:streamGenerateContent?alt=sse`, {
      method: 'POST', signal, headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key }, body: JSON.stringify(body(model)),
    });
    if (res.ok) {
      const events = read(res.body!);
      let end = '';
      for (;;) {
        const { done, value } = await events.next();
        if (done) throw new AiError('failed', `empty answer (${end || 'no reason'})`);
        end = ending(value) || end;
        if (pieces(value).length) return { model, first: value, events };
      }
    }
    if (res.status === 404) { retired.add(model); throw new AiError('failed', `${model} retired`); }
    if (res.status === 400 && kind === 'text' && i === 0 && /think/i.test(await res.clone().text())) { plain.add(model); continue; }
    throw await refusal(res);
  }
};

// The first model that starts to answer wins. The next one is started when the
// previous one refuses, or stays silent too long.
const ask = (kind: Kind, key: string, body: (model: string) => object, signal: AbortSignal): Promise<Answer> => new Promise((resolve, reject) => {
  const line = known(kind).filter((m, i, l) => !retired.has(m) && l.indexOf(m) === i)
    .sort((x, y) => Number(isTired(x)) - Number(isTired(y)));
  const running = new Map<string, AbortController>();
  const errors: AiError[] = [];
  let over = false;
  let asked = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const finish = (winner?: string) => { over = true; clearTimeout(timer); running.forEach((c, m) => { if (m !== winner) c.abort(); }); };
  signal.addEventListener('abort', () => { const w = over; finish(); if (!w) reject(new AiError('failed', 'stopped')); running.forEach((c) => c.abort()); }, { once: true });
  const next = async (): Promise<void> => {
    clearTimeout(timer);
    if (over) return;
    let model: string | undefined | null = line.shift();
    if (!model && !running.size && !asked && known(kind).every((m) => retired.has(m))) { asked = true; model = await newest(kind, key); }
    if (!model) {
      if (running.size) return;
      finish();
      // The most hopeful reason: a short wait beats an empty allowance.
      const why = errors.filter((e) => e.code === 'busy').sort((x, y) => x.wait - y.wait)[0] || errors.find((e) => e.code === 'quota') || errors.find((e) => !/retired/.test(e.message)) || errors[0];
      reject(why || new AiError('failed', `no ${kind} model available`));
      return;
    }
    const name = model;
    const ctrl = new AbortController();
    running.set(name, ctrl);
    if (kind === 'text') timer = setTimeout(next, PATIENCE);
    within(START, openAnswer(kind, name, key, body, ctrl.signal)).then((answer) => {
      if (over) { ctrl.abort(); return; }
      finish(name);
      resolve(answer);
    }, (e) => {
      running.delete(name);
      if (over) return;
      ctrl.abort();
      if (e?.code === 'busy') tire(name, e.wait > 5 ? e.wait : 30); else if (e?.code === 'quota') tire(name, 1800);
      errors.push(e instanceof AiError ? e : new AiError('busy', String(e?.message || e), 2));
      next();
    });
  };
  next();
});

// Hands over each piece of the answer. A model that breaks off is remembered.
const parts = async ({ model, first, events }: Answer, each: (part: any) => void): Promise<void> => {
  try {
    for (let data = first; ;) {
      pieces(data).forEach(each);
      const { done, value } = await within(STALL, events.next());
      if (done) return;
      data = value;
    }
  } catch (e) { tire(model, 60); throw e; }
};

const base64 = (buf: ArrayBuffer): string => {
  const bytes = new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768));
  return btoa(s);
};

const SIZES: Record<string, [number, number]> = { '16:9': [1280, 720], '9:16': [720, 1280], '4:3': [1024, 768], '3:4': [768, 1024], '1:1': [1024, 1024] };

// Pollinations, with the account of the site: a fraction of a cent per
// picture, much cheaper than Gemini. Needs credit on the account.
const lowCost = async (key: string, prompt: string, ratio: string, variant: number, signal: AbortSignal): Promise<string> => {
  const [width, height] = SIZES[ratio];
  const q = new URLSearchParams({ model: 'zimage', width: `${width}`, height: `${height}`, seed: `${variant % 100000}` });
  const res = await fetch(`https://gen.pollinations.ai/image/${encodeURIComponent(prompt.slice(0, 700))}?${q}`, { signal, headers: { Authorization: `Bearer ${key}` } });
  const type = res.headers.get('content-type') || '';
  if (res.ok && type.startsWith('image/')) return `data:${type.split(';')[0]};base64,${base64(await res.arrayBuffer())}`;
  const why = (await res.text().catch(() => '')).slice(0, 200);
  if ([401, 402, 403].includes(res.status)) throw new AiError('no_image', why);
  throw new AiError(res.status === 429 || res.status >= 500 ? 'busy' : 'failed', `pictures ${res.status} ${why}`, 5);
};

// Cloudflare Workers AI: FLUX.2, a photo model with a free allowance every day
// (10,000 "neurons", some tens of pictures) and no billing to switch on.
const flux = async (prompt: string, ratio: string, variant: number, signal: AbortSignal): Promise<string> => {
  const [width, height] = SIZES[ratio];
  const form = new FormData();
  Object.entries({ prompt: prompt.slice(0, 2000), width, height, seed: variant % 100000 }).forEach(([k, v]) => form.append(k, `${v}`));
  const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${env('CLOUDFLARE_ACCOUNT_ID')}/ai/run/@cf/black-forest-labs/flux-2-klein-4b`, { method: 'POST', signal, headers: { Authorization: `Bearer ${env('CLOUDFLARE_API_TOKEN')}` }, body: form });
  const raw = await res.text();
  if (res.ok) {
    const data = JSON.parse(raw);
    const image = String(data.result?.image || data.image || '');
    if (!image) throw new AiError('failed', 'empty picture');
    // The first characters of the data tell PNG and WebP from JPEG.
    return `data:image/${image.startsWith('iVBOR') ? 'png' : image.startsWith('UklGR') ? 'webp' : 'jpeg'};base64,${image}`;
  }
  const why = `${res.status} ${raw.slice(0, 200)}`;
  if ([401, 403, 404].includes(res.status) || /3036|daily free allocation/.test(raw)) throw new AiError('no_image', why);
  throw new AiError(res.status === 429 || res.status >= 500 ? 'busy' : 'failed', why, 5);
};

const others = [
  { name: 'flux', ready: () => !!(env('CLOUDFLARE_ACCOUNT_ID') && env('CLOUDFLARE_API_TOKEN')), draw: flux },
  { name: 'low cost', ready: () => !!env('POLLINATIONS_API_KEY'), draw: (p: string, r: string, v: number, s: AbortSignal) => lowCost(env('POLLINATIONS_API_KEY'), p, r, v, s) },
];

const draw = async (prompt: string, ratio: string, variant: number, signal: AbortSignal): Promise<string> => {
  const key = imageKey();
  let refused = true; // Gemini cannot draw at all for now, not just this picture
  if (key && Date.now() > imagesOffUntil) {
    try {
      const res = await ask('image', key, () => ({
        // "No text" alone is weak: naming the genres that carry text and
        // leading with the constraint holds up better.
        contents: [{ role: 'user', parts: [{ text: `Generate a photographic scene with ZERO text, letters, numbers, captions, labels, watermark or logo anywhere in the frame. This is NOT a poster, NOT a book cover, NOT an infographic, NOT a diagram, NOT an illustration, NOT a vector drawing. Subject: ${prompt}. One clear subject, rich detail, editorial quality.` }] }],
        generationConfig: { responseModalities: ['IMAGE'], imageConfig: { aspectRatio: ratio } },
      }), signal);
      let out = '';
      await parts(res, (p) => { if (p.inlineData) out = `data:${p.inlineData.mimeType};base64,${p.inlineData.data}`; });
      if (out) return out;
      refused = false;
    } catch (e: any) {
      if (signal.aborted) throw e;
      console.warn('[ai] picture:', e?.message || e);
      // Overloaded: worth a short wait, not a lesser picture.
      if (e.code === 'busy') throw e;
      refused = e.code === 'quota' || e.code === 'no_key';
      // Kept short, so that billing switched on at Google is noticed quickly.
      if (refused) imagesOffUntil = Date.now() + 5 * 60000;
    }
  }
  // The next ones, in order. When none is left, the page falls back on the free
  // service by itself, whose limit is counted per visitor.
  for (const o of others) {
    if (!o.ready() || Date.now() < (othersOff.get(o.name) || 0)) continue;
    try { return await o.draw(prompt, ratio, variant, signal); } catch (e: any) {
      if (signal.aborted || e?.code === 'busy') throw e;
      console.warn(`[ai] picture, ${o.name}:`, e?.message || e);
      if (e?.code === 'no_image') othersOff.set(o.name, Date.now() + 5 * 60000); else refused = false;
    }
  }
  throw new AiError(refused ? 'no_image' : 'failed', refused ? 'no picture credit' : 'this picture was refused');
};

const video = async (query: string, language: string, signal: AbortSignal): Promise<string | null> => {
  const key = env('YOUTUBE_API_KEY');
  if (!key) return null;
  const q = new URLSearchParams({ part: 'snippet', type: 'video', maxResults: '1', safeSearch: 'strict', relevanceLanguage: language, videoEmbeddable: 'true', q: query, key });
  const res = await fetch(`https://www.googleapis.com/youtube/v3/search?${q}`, { signal });
  if (!res.ok) return null;
  const id = ((await res.json()) as any)?.items?.[0]?.id?.videoId;
  return id ? `https://www.youtube-nocookie.com/embed/${id}` : null;
};

const json = (data: object, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

export default async function handler(req: Request): Promise<Response> {
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  // Only pages of this site. It stops other sites from using the keys through
  // a visitor's browser; a spending cap at Google covers the rest.
  const origin = req.headers.get('origin');
  if (!origin || new URL(origin).host !== req.headers.get('host')) return json({ error: 'forbidden' }, 403);

  let body: any;
  try { body = await req.json(); } catch { return json({ error: 'Invalid JSON body' }, 400); }
  const system = String(body?.system || '');
  const prompt = String(body?.prompt || '');
  if (!prompt || prompt.length + system.length > 400000) return json({ error: 'Invalid prompt' }, 400);

  const stop = new AbortController();
  req.signal?.addEventListener('abort', () => stop.abort(), { once: true });
  const encoder = new TextEncoder();
  let beat: ReturnType<typeof setInterval> | undefined;
  const stream = new ReadableStream<Uint8Array>({
    async start(out) {
      const raw = (s: string) => { try { out.enqueue(encoder.encode(s)); } catch { stop.abort(); } };
      const send = (data: object) => raw(`data: ${JSON.stringify(data)}\n\n`);
      // Something must be sent early and regularly or the host cuts the line.
      raw(':\n\n');
      beat = setInterval(() => raw(':\n\n'), 8000);
      try {
        if (body.kind === 'image') {
          send({ image: await draw(prompt.slice(0, 2000), SIZES[body.ratio] ? body.ratio : '16:9', Number(body.variant) || 0, stop.signal) });
        } else if (body.kind === 'video') {
          send({ video: await video(prompt.slice(0, 200), body.language === 'en' ? 'en' : 'fr', stop.signal) });
        } else {
          const key = textKey();
          if (!key) throw new AiError('no_key', 'no text key');
          const request = (model: string) => ({
            ...(system ? { systemInstruction: { parts: [{ text: system }] } } : {}),
            contents: [{ role: 'user', parts: [{ text: prompt }] }],
            generationConfig: {
              maxOutputTokens: Math.min(Number(body.maxTokens) || 8000, 24000),
              ...(body.json ? { responseMimeType: 'application/json' } : {}),
              ...thinking(model),
            },
          });
          for (let i = 0; ; i++) {
            const one = new AbortController();
            const halt = () => one.abort();
            stop.signal.addEventListener('abort', halt, { once: true });
            const res = await ask('text', key, request, one.signal);
            try { await parts(res, (p) => send({ text: p.text || '' })); break; } catch (e: any) {
              one.abort();
              if (stop.signal.aborted || i >= 2) throw e;
              console.warn('[ai]', res.model, 'broke off:', e?.message || e);
              send({ restart: true });
            } finally { stop.signal.removeEventListener('abort', halt); }
          }
        }
        send({ done: true });
      } catch (e: any) {
        if (!stop.signal.aborted) {
          console.warn('[ai]', body.kind || 'text', e?.message || e);
          send({ error: e?.code || 'failed', message: String(e?.message || e).slice(0, 300), wait: e?.wait || 0, all: !!e?.all });
        }
      }
      clearInterval(beat);
      try { out.close(); } catch { /* already closed */ }
    },
    cancel() { clearInterval(beat); stop.abort(); },
  });
  return new Response(stream, { headers: { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-store', 'X-Accel-Buffering': 'no' } });
}
