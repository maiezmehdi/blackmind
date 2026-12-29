// Text generation with an automatic fallback chain:
//   Gemini key 1 → key 2 → key 3 → Qwen (OpenAI-compatible).
// The first key/provider that answers wins; a quota/auth/error moves to the
// next. Gemini is preferred for quality; Qwen is the last-resort backup.

import { GoogleGenAI, Modality } from '@google/genai';
import { InferenceClient } from '@huggingface/inference';

const GEMINI_KEYS = [process.env.GEMINI_KEY_1, process.env.GEMINI_KEY_2, process.env.GEMINI_KEY_3].filter(Boolean) as string[];
// Google retires model names every few months (gemini-2.0-flash stopped on
// 1 June 2026, which silently pushed every request to the backup provider).
// So: try the configured name, then known ones, and if all are gone ask the
// API which models this key can use and take the newest.
type ModelKind = 'text' | 'image';
const PREFERRED: Record<ModelKind, string[]> = {
  text: [process.env.GEMINI_TEXT_MODEL || '', 'gemini-3.6-flash', 'gemini-2.5-flash'].filter(Boolean),
  image: [process.env.GEMINI_IMAGE_MODEL || '', 'gemini-2.5-flash-image'].filter(Boolean),
};
const PATTERN: Record<ModelKind, RegExp> = {
  text: /^gemini-(\d+(?:\.\d+)?)-flash(-lite)?$/,
  image: /^gemini-(\d+(?:\.\d+)?)-flash(-lite)?-image(?:-preview)?$/,
};
const working: Partial<Record<ModelKind, string>> = {};
const retired = new Set<string>();
const isRetired = (e: any): boolean => e?.status === 404 || /\b404\b|NOT_FOUND|is not found|no longer available|not supported for generateContent/i.test(String(e?.message || e));

const newestModel = async (ai: GoogleGenAI, kind: ModelKind): Promise<string | null> => {
  const found: { name: string; rank: number }[] = [];
  for await (const m of await ai.models.list({ config: { pageSize: 200 } })) {
    const name = (m.name || '').replace(/^models\//, '');
    const hit = PATTERN[kind].exec(name);
    if (hit && !retired.has(name)) found.push({ name, rank: Number(hit[1]) * 10 - (hit[2] ? 1 : 0) });
  }
  return found.sort((x, y) => y.rank - x.rank)[0]?.name || null;
};

const withModel = async <T,>(ai: GoogleGenAI, kind: ModelKind, run: (model: string) => Promise<T>): Promise<T> => {
  let last: any;
  const known = [working[kind], ...PREFERRED[kind]].filter((m, i, l): m is string => !!m && l.indexOf(m) === i && !retired.has(m));
  for (const model of known) {
    try { const out = await run(model); working[kind] = model; return out; }
    catch (e) { last = e; if (!isRetired(e)) throw e; retired.add(model); }
  }
  const model = await newestModel(ai, kind);
  if (!model) throw last || new Error(`no ${kind} model available`);
  const out = await run(model);
  working[kind] = model;
  return out;
};

// A key's free-tier text quota doesn't imply image quota — gemini-2.5-flash-image
// is a separate, often zero-quota metric on a plain free-tier key (confirmed via
// production 429s: "limit: 0, model: gemini-2.5-flash-preview-image" on keys that
// generate text fine). GEMINI_IMAGE_KEY is a dedicated key/project actually
// provisioned for image generation, tried first; the text keys remain as a
// fallback after it in case it also runs out.
const GEMINI_IMAGE_KEY = process.env.GEMINI_IMAGE_KEY || '';
const GEMINI_IMAGE_KEYS = [GEMINI_IMAGE_KEY, ...GEMINI_KEYS].filter((k, i, arr) => k && arr.indexOf(k) === i) as string[];

const QWEN_KEY = process.env.QWEN_API_KEY || '';
const QWEN_BASE = (process.env.QWEN_BASE_URL || 'https://openrouter.ai/api/v1').replace(/\/$/, '');
const QWEN_MODEL = process.env.QWEN_MODEL || 'openrouter/free';

const YOUTUBE_KEY = process.env.YOUTUBE_API_KEY || '';

export const hasTextProvider = (): boolean => GEMINI_KEYS.length > 0 || !!QWEN_KEY;

const MAX_RETRIES = 3;
const INITIAL_RETRY_DELAY = 2000;

// Fixes a couple of narrow, specifically-identified malformed-JSON patterns
// seen in real model output — never touches otherwise-valid JSON, so it's
// safe to always run before JSON.parse.
const repairJson = (s: string): string => s
  // Observed artifact: the key gets echoed as a string before its real
  // value, e.g. `"type": "type": "quiz"` — collapses to `"type": "quiz"`.
  .replace(/"(\w+)"\s*:\s*"\1"\s*:/g, '"$1":')
  // Trailing commas before a closing brace/bracket, which JSON.parse rejects
  // but which models produce constantly.
  .replace(/,(\s*[}\]])/g, '$1');

// Robustly pull a JSON object/array out of a model reply — tolerates code
// fences, <think> reasoning blocks, and prose around the JSON. Lets any free
// model (even reasoning ones) be used without breaking parsing.
export const extractJson = (s: string): string => {
  const noThink = String(s || '').replace(/<think>[\s\S]*?<\/think>/gi, '');
  const noFence = noThink.replace(/```json/gi, '').replace(/```/g, '');
  const start = noFence.indexOf('{');
  const end = noFence.lastIndexOf('}');
  const sliced = start >= 0 && end > start ? noFence.slice(start, end + 1) : noFence.trim();
  return repairJson(sliced);
};

// Free, keyless image generation (Pollinations / Flux). Renders directly in an
// <img>, so no billing is needed for course covers / illustrations.
// negative: things Flux should avoid — Pollinations supports this natively,
// which is far more reliable than "no text" prose alone at keeping generated
// gibberish text/letters/watermarks out of the image.
const DEFAULT_NEGATIVE = 'text, words, letters, writing, caption, subtitle, watermark, logo, signature, typography, infographic, diagram, poster, book cover, labels, chart';
// Optional — Pollinations is called via a plain <img src>, not fetch(), so
// there's no way to send an Authorization header; the key is passed as a
// query param instead. Without it, requests are anonymous: rate-limited to
// 1/15s and nologo is silently ignored (watermark stays). With it, they're
// attributed to the account (higher limits, watermark actually removed).
const POLLINATIONS_KEY = process.env.POLLINATIONS_API_KEY || '';
export const freeImageUrl = (prompt: string, w = 1280, h = 720, negative: string = DEFAULT_NEGATIVE, variant = 0): string => {
  const clean = (prompt || 'abstract').replace(/\s+/g, ' ').trim().slice(0, 320);
  let seed = variant; // same prompt + same variant = same picture
  for (let i = 0; i < clean.length; i++) seed = (seed * 31 + clean.charCodeAt(i)) >>> 0;
  const params = new URLSearchParams({ width: String(w), height: String(h), nologo: 'true', model: 'flux', seed: String(seed) });
  if (negative) params.set('negative', negative);
  if (POLLINATIONS_KEY) params.set('key', POLLINATIONS_KEY);
  return `https://image.pollinations.ai/prompt/${encodeURIComponent(clean)}?${params.toString()}`;
};

async function callWithRetry<T>(fn: () => Promise<T>, retries = MAX_RETRIES, delay = INITIAL_RETRY_DELAY): Promise<T> {
  try {
    return await fn();
  } catch (error: any) {
    const errorString = typeof error === 'string' ? error : (error?.message || JSON.stringify(error || {}));

    const isRateLimit = errorString.includes('429') || errorString.includes('RESOURCE_EXHAUSTED') || errorString.includes('rate') || error?.status === 429;
    const isInternalError = error?.status === 500 || errorString.includes('500') || errorString.includes('overloaded');
    const isHardQuota = errorString.includes('"limit":0') || errorString.includes('limit: 0') || errorString.includes('free_tier') || errorString.includes('insufficient');

    if (error?.name === 'AbortError') throw error;
    if (retries > 0 && !isHardQuota && (isRateLimit || isInternalError)) {
      await new Promise((resolve) => setTimeout(resolve, delay));
      return callWithRetry(fn, retries - 1, delay * 2 + Math.floor(Math.random() * 500));
    }
    throw error;
  }
}

interface ChatMessage { role: 'system' | 'user' | 'assistant'; content: string; }

// Core call: POST to the OpenAI-compatible /chat/completions endpoint.
const qwenChat = async (messages: ChatMessage[], opts: TextOptions & { temperature?: number } = {}): Promise<string> => {
  return callWithRetry(async () => {
    const res = await fetch(`${QWEN_BASE}/chat/completions`, {
      method: 'POST',
      signal: opts.signal,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${QWEN_KEY}`,
      },
      body: JSON.stringify({
        model: QWEN_MODEL,
        messages,
        temperature: opts.temperature ?? 0.7,
        max_tokens: opts.maxTokens ?? 4096,
        // No strict response_format: many free/router models reject it. JSON is
        // requested in the prompt and extracted robustly via extractJson().
      }),
    });

    if (!res.ok) {
      const body = await res.text().catch(() => '');
      throw new Error(`HTTP ${res.status} ${body.slice(0, 500)}`);
    }
    const data = await res.json();
    return data?.choices?.[0]?.message?.content?.trim() || '';
  });
};

// One Gemini attempt with a specific key (no retry — a failure means try the
// next key/provider instead of hammering an exhausted one).
const geminiOnce = async (key: string, system: string, user: string, opts: TextOptions): Promise<string> => {
  const ai = new GoogleGenAI({ apiKey: key });
  const res = await withModel(ai, 'text', (model) => ai.models.generateContent({
    model,
    contents: user,
    config: {
      systemInstruction: system,
      abortSignal: opts.signal,
      ...(opts.maxTokens ? { maxOutputTokens: opts.maxTokens } : {}),
      ...(opts.json ? { responseMimeType: 'application/json' } : {}),
    },
  }));
  const text = res.text?.trim() || '';
  if (!text) throw new Error('empty response');
  return text;
};

// One Gemini image attempt with a specific key → data URL, or throws.
//
// "No text" alone is a weak instruction — models still reach for it when the
// SUBJECT implies a designed, labeled artifact (a "course cover" reads like a
// book cover; "marketing", "cognitive architecture" etc. read like diagrams
// with captions). Naming and ruling out those specific visual genres, and
// leading with the constraint instead of appending it as an afterthought,
// holds up meaningfully better than a single trailing "no text" clause.
const geminiImageOnce = async (key: string, prompt: string, aspectRatio: string): Promise<string> => {
  const ai = new GoogleGenAI({ apiKey: key });
  const res = await withModel(ai, 'image', (model) => ai.models.generateContent({
    model,
    contents: `Generate a photographic or illustrative scene with ZERO text, letters, numbers, words, writing, captions, labels, watermark, logo, or typography of any kind, anywhere in the frame — not even stylized or partial lettering. This is NOT a poster, NOT a book/course cover, NOT an infographic, NOT a diagram or chart with labels. It is a plain visual scene, like a stock photo. Subject: ${prompt}. One clear subject, rich detail, editorial quality.`,
    config: { responseModalities: [Modality.IMAGE], imageConfig: { aspectRatio } },
  }));
  for (const part of res.candidates?.[0]?.content?.parts || []) {
    if (part.inlineData) return `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
  }
  throw new Error('no image data');
};

// width/height pairs matching each Gemini-supported aspect ratio string, used
// for the Pollinations fallback (which takes pixels, not a ratio).
const ASPECT_DIMENSIONS: Record<string, [number, number]> = {
  '16:9': [1280, 720],
  '9:16': [720, 1280],
  '4:3': [1024, 768],
  '3:4': [768, 1024],
  '1:1': [1024, 1024],
};

const HF_KEY = process.env.HUGGINGFACE_API_KEY || '';
const HF_IMAGE_MODEL = 'black-forest-labs/FLUX.1-dev';
// hf-inference (HF's own CPU-oriented endpoint) no longer serves GPU
// text-to-image models — routing through it 410s. fal-ai runs FLUX.1-dev via
// an async queue (submit → poll → fetch result), which the official
// @huggingface/inference SDK handles for us; hand-rolling a single POST like
// the Gemini/HF-inference calls above doesn't work against a queue-based
// provider.
const hfClient = HF_KEY ? new InferenceClient(HF_KEY) : null;

// One Hugging Face Inference Providers (fal-ai) FLUX.1-dev attempt → data
// URL, or throws. outputType: 'dataUrl' makes the SDK return a self-contained
// data: URL directly (not a blob: URL) — courses persist block.value as a
// plain string in localStorage, and a blob: URL goes dead the moment the
// page reloads.
const hfFluxImageOnce = async (prompt: string, aspectRatio: string): Promise<string> => {
  const [width, height] = ASPECT_DIMENSIONS[aspectRatio] || ASPECT_DIMENSIONS['4:3'];
  return await hfClient!.textToImage(
    {
      model: HF_IMAGE_MODEL,
      provider: 'fal-ai',
      inputs: prompt,
      parameters: { width, height, negative_prompt: DEFAULT_NEGATIVE },
    },
    { outputType: 'dataUrl' },
  );
};

// Image: try the dedicated image key (if set) then each text key, then
// Hugging Face FLUX.1-dev if configured, then fall back to Pollinations.
// Forcing every image to the same aspect ratio regardless of context (a
// cover vs. a small in-lesson illustration) not only looks wrong once
// placed, it can visibly warp/compress the model's own generated content
// when the subject doesn't naturally suit that shape — so callers pass what
// they actually need.
export const generateImage = async (prompt: string, aspectRatio: string = '4:3', variant = 0): Promise<string> => {
  for (let i = 0; i < GEMINI_IMAGE_KEYS.length; i++) {
    try {
      return await geminiImageOnce(GEMINI_IMAGE_KEYS[i], prompt, aspectRatio);
    } catch (e: any) {
      console.warn(`[ai] Gemini image key ${i + 1} failed, trying next:`, e?.message || e);
    }
  }
  if (HF_KEY) {
    try {
      return await hfFluxImageOnce(prompt, aspectRatio);
    } catch (e: any) {
      console.warn('[ai] Hugging Face FLUX.1-dev failed, falling back to Pollinations:', e?.message || e);
    }
  }
  const [w, h] = ASPECT_DIMENSIONS[aspectRatio] || ASPECT_DIMENSIONS['4:3'];
  return freeImageUrl(prompt, w, h, DEFAULT_NEGATIVE, variant);
};

// Finds a real, relevant YouTube video for a topic via the YouTube Data API v3
// (free daily quota). Returns an embeddable URL, or null if no key is set /
// the search fails / no results — callers fall back to a manual search link.
export const findYoutubeVideo = async (query: string, language = 'fr'): Promise<string | null> => {
  if (!YOUTUBE_KEY) return null;
  try {
    const params = new URLSearchParams({
      part: 'snippet',
      type: 'video',
      maxResults: '1',
      safeSearch: 'strict',
      relevanceLanguage: language,
      videoEmbeddable: 'true',
      q: query,
      key: YOUTUBE_KEY,
    });
    const res = await fetch(`https://www.googleapis.com/youtube/v3/search?${params.toString()}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const videoId = data?.items?.[0]?.id?.videoId;
    return videoId ? `https://www.youtube-nocookie.com/embed/${videoId}` : null;
  } catch (e: any) {
    console.warn('[ai] YouTube search failed:', e?.message || e);
    return null;
  }
};

// Some free-tier fallback models occasionally answer with a moderation /
// classification label instead of real content (e.g. "User Safety: safe")
// when they don't follow the system prompt well. Treat that as a failed
// attempt so the next provider in the chain gets tried, instead of
// surfacing that junk straight to the user.
const isUsableResponse = (text: string, expectJson: boolean): boolean => {
  const t = (text || '').trim();
  if (!t) return false;
  if (expectJson && !t.includes('{')) return false;
  if (/^(user safety|safety rating|content flagged|i cannot assist|i can't assist)/i.test(t)) return false;
  if (expectJson && t.length < 20) return false;
  return true;
};

export interface TextOptions { json?: boolean; maxTokens?: number; signal?: AbortSignal }

const sleep = (ms: number, signal?: AbortSignal) => new Promise<void>((resolve, reject) => {
  const id = setTimeout(resolve, ms);
  signal?.addEventListener('abort', () => { clearTimeout(id); reject(new DOMException('stopped', 'AbortError')); }, { once: true });
});

// Unified text generation: try each Gemini key in order, then Qwen. A course
// makes many calls in a row, so a per-minute limit is waited out rather than
// treated as a failure.
export const generateText = async (system: string, user: string, opts: TextOptions = {}): Promise<string> => {
  let lastErr: any = new Error('no_provider');
  for (let round = 0; round < 3; round++) {
    if (round) await sleep(round * 9000, opts.signal);
    let busy = false;
    for (let i = 0; i < GEMINI_KEYS.length; i++) {
      opts.signal?.throwIfAborted();
      try {
        const text = await geminiOnce(GEMINI_KEYS[i], system, user, opts);
        if (!isUsableResponse(text, !!opts.json)) throw new Error(`unusable response: ${text.slice(0, 80)}`);
        return text;
      } catch (e: any) {
        if (opts.signal?.aborted) throw e;
        lastErr = e;
        const msg = String(e?.message || e);
        if (/429|RESOURCE_EXHAUSTED|503|overloaded|UNAVAILABLE/.test(msg) && !/limit: ?0|PerDay/i.test(msg)) busy = true;
        console.warn(`[ai] Gemini key ${i + 1} failed, trying next:`, msg);
      }
    }
    if (QWEN_KEY) {
      opts.signal?.throwIfAborted();
      try {
        const text = await qwenChat(
          [system ? { role: 'system', content: system } : null, { role: 'user', content: user }].filter(Boolean) as ChatMessage[],
          opts,
        );
        if (!isUsableResponse(text, !!opts.json)) throw new Error(`unusable response: ${text.slice(0, 80)}`);
        return text;
      } catch (e: any) {
        if (opts.signal?.aborted) throw e;
        lastErr = e;
        console.warn('[ai] Qwen fallback failed:', e?.message || e);
      }
    }
    if (!busy) break;
  }
  throw lastErr;
};
