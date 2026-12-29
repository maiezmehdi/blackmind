// Temporary, preview deployments only: writes a real course and times it.
import ai from './ai';
import { planCourse, writeLesson, outlineOf, pool } from '../services/courseBuilder';
import { blockText } from '../lib/course';
export const config = { runtime: 'edge' };
export default async function handler(req: Request): Promise<Response> {
  if (process.env.VERCEL_ENV !== 'preview') return new Response('Not found', { status: 404 });
  const url = new URL(req.url);
  const topic = (url.searchParams.get('topic') || 'Comprendre les trous noirs, pour des adultes curieux').slice(0, 200);
  const real = globalThis.fetch;
  globalThis.fetch = ((u: any, o: any) => (u === '/api/ai' ? ai(new Request(`${url.origin}/api/ai`, { ...o, headers: { ...o.headers, origin: url.origin, host: url.host } })) : real(u, o))) as any;
  const enc = new TextEncoder();
  return new Response(new ReadableStream({
    async start(c) {
      const t = Date.now();
      const say = (s: string) => c.enqueue(enc.encode(`${((Date.now() - t) / 1000).toFixed(1)}s ${s}\n`));
      setTimeout(() => { say('STOP'); try { c.close(); } catch {} }, 54000);
      const beat = setInterval(() => c.enqueue(enc.encode(' ')), 3000);
      try {
        let seen = 0;
        const { plan, commentary } = await planCourse(topic, [], { lang: 'fr', force: true, onDraft: (d) => { if (d.text && !seen) { seen = 1; say('first words'); } if (d.titles.length && seen < 2) { seen = 2; say('first title'); } } });
        say(`plan: ${commentary}`);
        if (!plan) return;
        say(JSON.stringify(plan));
        const pic = url.searchParams.has('image') ? fetch(`https://image.pollinations.ai/prompt/${encodeURIComponent(plan.cover.slice(0, 320))}?width=1280&height=720&nologo=true&seed=1`, { headers: { Origin: url.origin } }).then(async (r) => `${r.status} cors=${r.headers.get("access-control-allow-origin")} ${r.headers.get("content-type")} ${r.ok ? (await r.arrayBuffer()).byteLength : (await r.text()).slice(0, 160)}`).then((d) => say(`image ${d}`), (e) => say(`image ${e.message}`)) : null;
        const jobs = plan.modules.flatMap((m) => m.lessons.map((l) => ({ m, l })));
        await pool(jobs, 6, async ({ m, l }, i) => {
          const s = Date.now();
          try {
            const out = await writeLesson({ courseTitle: plan.title, level: plan.level, outline: outlineOf(plan.modules), module: m.title, title: l.title, goal: l.goal, ideas: l.ideas, video: l.video }, { lang: 'fr' });
            say(`lesson ${i + 1} in ${((Date.now() - s) / 1000).toFixed(1)}s, ${out.reduce((n, x) => n + blockText(x).split(/\s+/).length, 0)} words: ${out.map((x) => x.type).join(' ')}`);
            if (i === 1) say(JSON.stringify(out.filter((x) => ['compare','timeline','chart','cards','steps','image'].includes(x.type))));
          } catch (e: any) { say(`lesson ${i + 1} FAILED ${e.code} ${e.message}`); }
        });
        say('all lessons'); await pic;
      } catch (e: any) { say(`FAILED ${e.code} ${e.message}`); } finally { clearInterval(beat); c.close(); }
    },
  }));
}
