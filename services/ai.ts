// The browser side of the AI: every request goes to api/ai.ts, which holds the
// keys and streams the answer back.

export type AiCode = 'no_key' | 'busy' | 'quota' | 'failed';
export class AiError extends Error {
  constructor(public code: AiCode, message: string, public wait = 0) { super(message); this.name = 'AiError'; }
}
export interface TextOptions {
  json?: boolean; maxTokens?: number; signal?: AbortSignal;
  onText?: (soFar: string) => void; // called as the answer is being written
}

// A per-minute limit concerns every request at once: when one meets it, all
// wait for the same moment instead of each discovering it.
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
    if (data.error) throw new AiError(data.error, data.message || data.error, data.wait);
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
      quietUntil = Math.max(quietUntil, Date.now() + wait);
    }
  }
};

export const generateText = async (system: string, prompt: string, { json, maxTokens, signal, onText }: TextOptions = {}): Promise<string> => {
  let text = '';
  await call({ kind: 'text', system, prompt, json, maxTokens }, signal, (d) => { text += d.text || ''; onText?.(text); }, () => { text = ''; });
  text = text.trim();
  if (!text || (json && !text.includes('{'))) throw new AiError('failed', `unusable answer: ${text.slice(0, 80)}`);
  return text;
};

export const generateImage = async (prompt: string, ratio = '4:3', variant = 0): Promise<string> => {
  let image = '';
  await call({ kind: 'image', prompt, ratio, variant }, undefined, (d) => { image = d.image || image; });
  if (!image) throw new AiError('failed', 'no picture');
  return image;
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
export const extractJson = (s: string): string => {
  const plain = String(s || '').replace(/<think>[\s\S]*?<\/think>/gi, '').replace(/```json/gi, '').replace(/```/g, '');
  const start = plain.indexOf('{');
  const end = plain.lastIndexOf('}');
  return (start >= 0 && end > start ? plain.slice(start, end + 1) : plain.trim())
    .replace(/"(\w+)"\s*:\s*"\1"\s*:/g, '"$1":')
    .replace(/,(\s*[}\]])/g, '$1');
};
