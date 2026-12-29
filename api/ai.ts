// Vercel Edge Function: every AI call goes through here, so the keys never
// reach the browser. One key writes, one key draws:
//   GEMINI_TEXT_KEY    text  (else the older name "Gemini")
//   GEMINI_IMAGE_KEY   images (else GEMINI_API_KEY, else the text key)
// The same key can serve for both. YOUTUBE_API_KEY finds videos.
//
// Answers are streamed as server-sent events:
//   {"text":"…"}      a piece of text, as it is written
//   {"image":"data:…"} a picture
//   {"error":"…","message":"…","wait":seconds}  no_key | busy | quota | failed
//   {"done":true}
export const config = { runtime: 'edge' };

const env = (name: string): string => (process.env[name] || '').trim();
const textKey = () => env('GEMINI_TEXT_KEY') || env('GEMINI_API_KEY_1') || env('Gemini');
const imageKey = () => env('GEMINI_IMAGE_KEY') || env('GEMINI_API_KEY') || textKey();

const API = 'https://generativelanguage.googleapis.com/v1beta';
type Kind = 'text' | 'image';

// Google retires model names regularly. Try the configured name, then known
// ones; if all are gone, ask which models this key can use and take the newest.
const known = (kind: Kind): string[] => (kind === 'text'
  ? [env('GEMINI_TEXT_MODEL'), 'gemini-3.6-flash', 'gemini-2.5-flash']
  : [env('GEMINI_IMAGE_MODEL'), 'gemini-2.5-flash-image']).filter(Boolean);
const PATTERN: Record<Kind, RegExp> = {
  text: /^gemini-(\d+(?:\.\d+)?)-flash(-lite)?$/,
  image: /^gemini-(\d+(?:\.\d+)?)-flash(-lite)?-image(?:-preview)?$/,
};
const working: Partial<Record<Kind, string>> = {};
const retired = new Set<string>();
const plain = new Set<string>(); // models that refuse the thinking setting
let imagesOffUntil = 0; // the key has no picture quota: do not ask every time

class AiError extends Error {
  constructor(public code: 'no_key' | 'busy' | 'quota' | 'failed', message: string, public wait = 0) { super(message); }
}

const newest = async (kind: Kind, key: string): Promise<string | null> => {
  const res = await fetch(`${API}/models?pageSize=200`, { headers: { 'x-goog-api-key': key } });
  if (!res.ok) return null;
  const data: any = await res.json();
  return (data.models || [])
    .map((m: any) => String(m.name || '').replace(/^models\//, ''))
    .map((name: string) => ({ name, hit: PATTERN[kind].exec(name) }))
    .filter((x: any) => x.hit && !retired.has(x.name))
    .sort((x: any, y: any) => (Number(y.hit[1]) * 10 - (y.hit[2] ? 1 : 0)) - (Number(x.hit[1]) * 10 - (x.hit[2] ? 1 : 0)))[0]?.name || null;
};

// Lessons need good writing, not long hidden reasoning: keeping it short is
// the largest single gain in waiting time.
const thinking = (model: string): object => {
  if (plain.has(model)) return {};
  const version = Number(/^gemini-(\d+(?:\.\d+)?)/.exec(model)?.[1] || 0);
  if (version >= 3) return { thinkingConfig: { thinkingLevel: 'low' } };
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
  if (res.status === 429) return /limit: ?0\b|PerDay|per day/i.test(raw) ? new AiError('quota', message) : new AiError('busy', message, wait || 10);
  if (res.status === 503 || res.status === 500) return new AiError('busy', message, 3);
  if (res.status === 401 || res.status === 403 || /API key/i.test(message)) return new AiError('no_key', message);
  return new AiError('failed', `${res.status} ${message}`);
};

const ask = async (kind: Kind, key: string, body: (model: string) => object, signal: AbortSignal): Promise<Response> => {
  const run = async (model: string): Promise<Response | null> => {
    for (let i = 0; i < 2; i++) {
      const res = await fetch(`${API}/models/${model}:streamGenerateContent?alt=sse`, {
        method: 'POST', signal, headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key }, body: JSON.stringify(body(model)),
      });
      if (res.ok) { working[kind] = model; return res; }
      if (res.status === 404) { retired.add(model); if (working[kind] === model) delete working[kind]; return null; }
      if (res.status === 400 && kind === 'text' && !plain.has(model)) {
        const copy = await res.clone().text();
        if (/think/i.test(copy)) { plain.add(model); continue; }
      }
      throw await refusal(res);
    }
    return null;
  };
  for (const model of [working[kind], ...known(kind)]) {
    if (!model || retired.has(model)) continue;
    const res = await run(model);
    if (res) return res;
  }
  const model = await newest(kind, key);
  const res = model && await run(model);
  if (!res) throw new AiError('failed', `no ${kind} model available`);
  return res;
};

// Reads Google's event stream and hands over each part.
const parts = async (res: Response, each: (part: any) => void): Promise<string> => {
  const reader = res.body!.pipeThrough(new TextDecoderStream()).getReader();
  let rest = '';
  let end = '';
  const line = (s: string) => {
    if (!s.startsWith('data:')) return;
    const data = JSON.parse(s.slice(5));
    if (data.error) throw new AiError(data.error.code === 429 || data.error.code === 503 ? 'busy' : 'failed', data.error.message || 'stream error', 5);
    const c = data.candidates?.[0];
    end = c?.finishReason || data.promptFeedback?.blockReason || end;
    for (const p of c?.content?.parts || []) if (!p.thought) each(p);
  };
  for (;;) {
    const { done, value } = await reader.read();
    rest += value || '';
    const lines = rest.split(/\r?\n/);
    rest = done ? '' : lines.pop()!;
    lines.forEach(line);
    if (done) return end;
  }
};

const base64 = (buf: ArrayBuffer): string => {
  const bytes = new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768));
  return btoa(s);
};

const SIZES: Record<string, [number, number]> = { '16:9': [1280, 720], '9:16': [720, 1280], '4:3': [1024, 768], '3:4': [768, 1024], '1:1': [1024, 1024] };
const AVOID = 'text, words, letters, writing, caption, watermark, logo, signature, infographic, diagram, poster, book cover, labels';

// Free picture service, only when the key has no picture quota: a course
// keeps its illustrations.
const freeImage = async (prompt: string, ratio: string, variant: number, signal: AbortSignal): Promise<string> => {
  const [width, height] = SIZES[ratio];
  let seed = variant;
  for (const ch of prompt) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
  const q = new URLSearchParams({ width: `${width}`, height: `${height}`, nologo: 'true', model: 'flux', seed: `${seed}`, negative: AVOID });
  if (env('POLLINATIONS_API_KEY')) q.set('key', env('POLLINATIONS_API_KEY'));
  const res = await fetch(`https://image.pollinations.ai/prompt/${encodeURIComponent(prompt.slice(0, 320))}?${q}`, { signal });
  const type = res.headers.get('content-type') || '';
  if (!res.ok || !type.startsWith('image/')) throw new AiError(res.status === 429 ? 'busy' : 'failed', `picture service ${res.status}`, 6);
  return `data:${type.split(';')[0]};base64,${base64(await res.arrayBuffer())}`;
};

const draw = async (prompt: string, ratio: string, variant: number, signal: AbortSignal): Promise<string> => {
  const key = imageKey();
  if (key && Date.now() > imagesOffUntil) {
    try {
      const res = await ask('image', key, () => ({
        // "No text" alone is weak: naming the genres that carry text and
        // leading with the constraint holds up better.
        contents: [{ role: 'user', parts: [{ text: `Generate a photographic scene with ZERO text, letters, numbers, captions, labels, watermark or logo anywhere in the frame. This is NOT a poster, NOT a book cover, NOT an infographic, NOT a diagram. Subject: ${prompt}. One clear subject, rich detail, editorial quality.` }] }],
        generationConfig: { responseModalities: ['IMAGE'], imageConfig: { aspectRatio: ratio } },
      }), signal);
      let out = '';
      await parts(res, (p) => { if (p.inlineData) out = `data:${p.inlineData.mimeType};base64,${p.inlineData.data}`; });
      if (out) return out;
    } catch (e: any) {
      if (signal.aborted) throw e;
      if (e.code === 'quota' || e.code === 'no_key') imagesOffUntil = Date.now() + 30 * 60000;
      console.warn('[ai] picture:', e?.message || e);
    }
  }
  return freeImage(prompt, ratio, variant, signal);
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
          const res = await ask('text', key, (model) => ({
            ...(system ? { systemInstruction: { parts: [{ text: system }] } } : {}),
            contents: [{ role: 'user', parts: [{ text: prompt }] }],
            generationConfig: {
              maxOutputTokens: Math.min(Number(body.maxTokens) || 8000, 24000),
              ...(body.json ? { responseMimeType: 'application/json' } : {}),
              ...thinking(model),
            },
          }), stop.signal);
          let any = false;
          const end = await parts(res, (p) => { if (p.text) { any = true; send({ text: p.text }); } });
          if (!any) throw new AiError('failed', `empty answer (${end || 'no reason'})`);
        }
        send({ done: true });
      } catch (e: any) {
        if (!stop.signal.aborted) {
          console.warn('[ai]', body.kind || 'text', e?.message || e);
          send({ error: e?.code || 'failed', message: String(e?.message || e).slice(0, 300), wait: e?.wait || 0 });
        }
      }
      clearInterval(beat);
      try { out.close(); } catch { /* already closed */ }
    },
    cancel() { clearInterval(beat); stop.abort(); },
  });
  return new Response(stream, { headers: { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-store', 'X-Accel-Buffering': 'no' } });
}
