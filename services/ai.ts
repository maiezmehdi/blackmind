// The browser side of the AI: every request goes to api/ai.ts, which holds the
// keys and streams the answer back.

export type AiCode = 'no_key' | 'no_image' | 'busy' | 'quota' | 'failed';
export class AiError extends Error {
  constructor(public code: AiCode, message: string, public wait = 0, public all = false) { super(message); this.name = 'AiError'; }
}
export interface TextOptions {
  json?: boolean; maxTokens?: number; signal?: AbortSignal;
  onText?: (soFar: string) => void; // called as the answer is being written
}

// A per-minute limit concerns every request at once: when one meets it, all
// wait for the same moment instead of each discovering it. An overloaded model
// only delays the request that met it.
let quietUntil = 0;
const pause = (until: number, signal?: AbortSignal): Promise<void> => new Promise((resolve, reject) => {
  const stopped = () => { clearTimeout(id); reject(new DOMException('stopped', 'AbortError')); };
  const id = setTimeout(() => { signal?.removeEventListener('abort', stopped); resolve(); }, Math.max(0, until - Date.now()));
  signal?.addEventListener('abort', stopped, { once: true });
});

const once = async (body: object, signal: AbortSignal | undefined, each: (data: any) => void): Promise<void> => {
  const res = await fetch('/api/ai', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal });
  if (!res.ok || !res.body) throw new AiError(res.status >= 500 || res.status === 429 ? 'busy' : 'failed', `HTTP ${res.status}`, 3);
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let rest = '';
  let done = false;
  const line = (s: string) => {
    if (!s.startsWith('data:')) return;
    const data = JSON.parse(s.slice(5));
    if (data.error) throw new AiError(data.error, data.message || data.error, data.wait, data.all);
    if (data.done) done = true; else each(data);
  };
  for (;;) {
    const chunk = await reader.read();
    rest += chunk.value || '';
    const lines = rest.split('\n');
    rest = chunk.done ? '' : lines.pop()!;
    lines.forEach(line);
    if (chunk.done) break;
  }
  if (!done) throw new AiError('busy', 'answer cut short', 1);
};

const TRIES = 6;
const call = async (body: object, signal: AbortSignal | undefined, each: (data: any) => void, restart?: () => void): Promise<void> => {
  for (let i = 1; ; i++) {
    if (quietUntil > Date.now()) await pause(quietUntil + Math.random() * 1500, signal);
    signal?.throwIfAborted();
    try { restart?.(); await once(body, signal, each); return; } catch (e: any) {
      if (signal?.aborted) throw e;
      // A lost connection is worth another try too.
      const busy = e instanceof AiError ? e.code === 'busy' : e instanceof TypeError;
      if (!busy || i >= TRIES) throw e;
      const wait = Math.min(60, e.wait || 2 * i) * 1000;
      console.warn(`[ai] busy, next try in ${wait / 1000}s:`, e.message);
      if (e.all) quietUntil = Math.max(quietUntil, Date.now() + wait); else await pause(Date.now() + wait, signal);
    }
  }
};

export const generateText = async (system: string, prompt: string, { json, maxTokens, signal, onText }: TextOptions = {}): Promise<string> => {
  let text = '';
  let shown = 0; // after a restart, wait for the new text to catch up
  await call({ kind: 'text', system, prompt, json, maxTokens }, signal, (d) => {
    if (d.restart) { text = ''; return; }
    text += d.text || '';
    if (text.length > shown) { shown = text.length; onText?.(text); }
  }, () => { text = ''; });
  text = text.trim();
  if (!text || (json && !text.includes('{'))) throw new AiError('failed', `unusable answer: ${text.slice(0, 80)}`);
  return text;
};

// The free picture service gives one picture every 45 seconds. Requests take
// their turn; one the author is waiting for goes first.
const TURN = 47000;
const SIZES: Record<string, [number, number]> = { '16:9': [1280, 720], '4:3': [1024, 768], '1:1': [1024, 1024] };
let slowUntil = 0;
export const slowPictures = (): boolean => Date.now() < slowUntil;
let nextTurn = 0;
let turning = false;
const line: (() => Promise<void>)[] = [];
const advance = async () => {
  if (turning) return;
  turning = true;
  while (line.length) {
    await pause(nextTurn);
    const work = line.shift();
    nextTurn = Date.now() + TURN;
    await work?.();
  }
  turning = false;
};
const freeImage = (prompt: string, ratio: string, variant: number, first: boolean, tries = 3): Promise<string> => new Promise((resolve, reject) => {
  const work = async () => {
    try {
      const [width, height] = SIZES[ratio] || SIZES['16:9'];
      const q = new URLSearchParams({ width: `${width}`, height: `${height}`, seed: `${variant % 100000}`, nologo: 'true' });
      const res = await fetch(`https://image.pollinations.ai/prompt/${encodeURIComponent(prompt.slice(0, 480))}?${q}`);
      if (!res.ok || !res.headers.get('content-type')?.startsWith('image/')) throw new AiError('busy', `free picture ${res.status}`);
      const blob = await res.blob();
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new AiError('failed', 'unreadable picture'));
      reader.readAsDataURL(blob);
    } catch (e) {
      if (tries > 1) freeImage(prompt, ratio, variant, first, tries - 1).then(resolve, reject); else reject(e);
    }
  };
  if (first) line.unshift(work); else line.push(work);
  advance();
});

export const generateImage = async (prompt: string, ratio = '16:9', variant = 0, first = false): Promise<string> => {
  if (!slowPictures()) {
    let image = '';
    try {
      await call({ kind: 'image', prompt, ratio, variant }, undefined, (d) => { image = d.image || image; });
      if (image) return image;
    } catch (e: any) {
      // One picture refused, or Gemini overloaded for long: only this one is
      // drawn elsewhere. No credit at all: every picture is, for a while.
      if (e?.code === 'no_image') slowUntil = Date.now() + 5 * 60000;
      console.warn('[ai] picture drawn by the free service:', e?.message || e);
    }
  }
  return freeImage(prompt, ratio, variant, first);
};

// A real, embeddable video on the subject, or null: the lesson then shows a
// search link.
export const findYoutubeVideo = async (query: string, language = 'fr'): Promise<string | null> => {
  let video: string | null = null;
  try { await call({ kind: 'video', prompt: query, language }, undefined, (d) => { video = d.video || null; }); }
  catch (e: any) { console.warn('[ai] video:', e?.message || e); }
  return video;
};

// Pulls the JSON object out of an answer, whatever surrounds it, and fixes the
// two slips models make: a key echoed as its own value, and trailing commas.
const mend = (s: string): string => s.replace(/"(\w+)"\s*:\s*"\1"\s*:/g, '"$1":').replace(/,(\s*[}\]])/g, '$1');

// The complete {…} objects found directly inside a list, read one by one.
const objects = (s: string, from: number): string[] => {
  const out: string[] = [];
  let depth = 0; let start = -1; let text = false;
  for (let i = from; i < s.length; i++) {
    const ch = s[i];
    if (text) { if (ch === '\\') i++; else if (ch === '"') text = false; continue; }
    if (ch === '"') text = true;
    else if (ch === '{') { if (!depth++) start = i; }
    else if (ch === '}') { if (depth && !--depth) out.push(s.slice(start, i + 1)); }
  }
  return out;
};

export const parseJson = (raw: string): any => {
  const plain = String(raw || '').replace(/<think>[\s\S]*?<\/think>/gi, '').replace(/^\s*```(?:json)?|```\s*$/gi, '');
  const start = plain.indexOf('{');
  const end = plain.lastIndexOf('}');
  const body = start >= 0 && end > start ? plain.slice(start, end + 1) : plain.trim();
  try { return JSON.parse(mend(body)); } catch (e) {
    // One slip in a long lesson must not cost the whole lesson: keep every
    // block that can be read.
    const list = /"(?:blocks|content)"\s*:\s*\[/.exec(body);
    if (!list) throw e;
    const blocks = objects(body, list.index + list[0].length)
      .map((x) => { try { return JSON.parse(mend(x)); } catch { try { return JSON.parse(mend(x).replace(/([{,]\s*)([A-Za-z]\w*)\s*:/g, '$1"$2":')); } catch { return null; } } })
      .filter(Boolean);
    if (!blocks.length) throw e;
    return { blocks };
  }
};
