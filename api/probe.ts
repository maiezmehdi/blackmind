// Temporary, preview deployments only: how fast each model answers.
export const config = { runtime: 'edge' };
const API = 'https://generativelanguage.googleapis.com/v1beta/models';
const NAMES = ['Gemini', 'Geminii', 'Geminiii', 'GEMINI_API_KEY', 'Geminikey', 'Geminiapikey', 'GEMINI_TEXT_KEY', 'GEMINI_IMAGE_KEY'];
export default async function handler(req: Request): Promise<Response> {
  if (process.env.VERCEL_ENV !== 'preview') return new Response('Not found', { status: 404 });
  const jobs = (new URL(req.url).searchParams.get('jobs') || '').split(',').slice(0, 8).map((x) => x.split(':'));
  const enc = new TextEncoder();
  return new Response(new ReadableStream({
    async start(c) {
      const beat = setInterval(() => c.enqueue(enc.encode(' \n')), 3000);
      c.enqueue(enc.encode(' \n'));
      await Promise.all(jobs.map(async ([name, model, think]) => {
        const say = (s: string) => c.enqueue(enc.encode(`${name} ${model} ${think || '-'} ${s}\n`));
        if (!NAMES.includes(name) || !/^gemini-[\w.-]+$/.test(model || '')) return say('?');
        const t = Date.now();
        const s = () => ((Date.now() - t) / 1000).toFixed(1);
        let first = ''; let chars = 0; let use: any = {};
        try {
          const r = await fetch(`${API}/${model}:streamGenerateContent?alt=sse`, {
            method: 'POST', signal: AbortSignal.timeout(50000), headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env[name]!.trim() },
            body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: 'Écris une leçon complète de 900 mots sur la formation des trous noirs, pour débutants, avec un exemple développé, un exercice corrigé et trois questions. Réponds en JSON : {"blocks":[{"type":"text","value":"Markdown"}]}' }] }], generationConfig: { maxOutputTokens: 16000, responseMimeType: 'application/json', ...(think ? { thinkingConfig: { thinkingLevel: think } } : {}) } }),
          });
          if (!r.ok) return say(`HTTP ${r.status} ${s()}s ${(await r.text()).replace(/\s+/g, ' ').slice(0, 260)}`);
          const rd = r.body!.pipeThrough(new TextDecoderStream()).getReader();
          let rest = '';
          for (;;) {
            const { done, value } = await rd.read();
            rest += value || '';
            const l = rest.split(/\r?\n/); rest = l.pop()!;
            for (const x of l) if (x.startsWith('data:')) { const d = JSON.parse(x.slice(5)); use = d.usageMetadata || use; for (const p of d.candidates?.[0]?.content?.parts || []) if (p.text && !p.thought) { first ||= s(); chars += p.text.length; } }
            if (done) break;
          }
          say(`first ${first}s total ${s()}s chars ${chars} out ${use.candidatesTokenCount} thoughts ${use.thoughtsTokenCount || 0}`);
        } catch (e: any) { say(`${e?.name} ${s()}s first ${first} chars ${chars}`); }
      }));
      clearInterval(beat); c.close();
    },
  }));
}
