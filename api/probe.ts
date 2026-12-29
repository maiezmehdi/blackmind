// Temporary, preview deployments only: which keys answer, and how fast.
export const config = { runtime: 'edge' };
const API = 'https://generativelanguage.googleapis.com/v1beta/models';
export default async function handler(req: Request): Promise<Response> {
  if (process.env.VERCEL_ENV !== 'preview') return new Response('Not found', { status: 404 });
  const q = new URL(req.url).searchParams;
  const name = q.get('key') || '';
  const NAMES = ['GEMINI_TEXT_KEY', 'GEMINI_IMAGE_KEY', 'Gemini', 'Geminii', 'Geminiii', 'GEMINI_API_KEY', 'Geminikey', 'Geminiapikey'];
  if (!name) {
    const all = await Promise.all(NAMES.map(async (n) => {
      const k = (process.env[n] || '').trim();
      if (!k) return [n, 'absent'];
      const r = await fetch(`${API}?pageSize=200`, { headers: { 'x-goog-api-key': k } });
      const d: any = await r.json().catch(() => ({}));
      return [n, r.status, r.ok ? (d.models || []).map((m: any) => m.name.slice(7)).filter((m: string) => /^gemini-[\d.]+-flash/.test(m)).join(' ') : String(d.error?.message).slice(0, 120)];
    }));
    return Response.json(all);
  }
  if (!NAMES.includes(name)) return new Response('?', { status: 400 });
  const model = q.get('model') || 'gemini-2.5-flash';
  if (!/^gemini-[\w.-]+$/.test(model)) return new Response('?', { status: 400 });
  const think = q.get('think');
  const image = q.has('image');
  const body = image
    ? { contents: [{ parts: [{ text: 'A black sphere on a dark table, studio photograph' }] }], generationConfig: { responseModalities: ['IMAGE'] } }
    : { contents: [{ parts: [{ text: 'Écris une leçon de 350 mots en Markdown sur la formation des trous noirs, avec un exemple et trois questions.' }] }], generationConfig: { maxOutputTokens: 8000, ...(think ? { thinkingConfig: /^\d+$/.test(think) ? { thinkingBudget: Number(think) } : { thinkingLevel: think } } : {}) } };
  const t = Date.now();
  const r = await fetch(`${API}/${model}:generateContent`, { method: 'POST', signal: AbortSignal.timeout(22000), headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env[name]!.trim() }, body: JSON.stringify(body) }).catch((e) => e);
  if (!(r instanceof Response)) return Response.json({ model, think, error: String(r?.name), ms: Date.now() - t });
  const d: any = await r.json().catch(() => ({}));
  const parts = d.candidates?.[0]?.content?.parts || [];
  return Response.json({ model, think, status: r.status, ms: Date.now() - t, chars: parts.map((p: any) => p.text || '').join('').length, image: parts.some((p: any) => p.inlineData), usage: d.usageMetadata && { out: d.usageMetadata.candidatesTokenCount, thoughts: d.usageMetadata.thoughtsTokenCount }, error: d.error && JSON.stringify(d.error).slice(0, 500) });
}
