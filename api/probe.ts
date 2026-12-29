// Temporary, preview deployments only: which free picture address answers.
export const config = { runtime: 'edge' };
export default async function handler(): Promise<Response> {
  if (process.env.VERCEL_ENV !== 'preview') return new Response('Not found', { status: 404 });
  const key = (process.env.POLLINATIONS_API_KEY || '').trim();
  const p = encodeURIComponent('Black sphere on a dark table, studio photograph');
  const old = `https://image.pollinations.ai/prompt/${p}`;
  const gen = `https://gen.pollinations.ai/image/${p}`;
  const bearer = { Authorization: `Bearer ${key}` };
  const tries: [string, string, any][] = [
    ['old bare', old, {}], ['old size', `${old}?width=1280&height=720`, {}], ['old flux', `${old}?width=1280&height=720&model=flux&seed=7&nologo=true`, {}],
    ['old seed big', `${old}?seed=4000000000`, {}], ['old negative', `${old}?negative=text`, {}],
    ['gen flux', `${gen}?model=flux&width=1280&height=720`, bearer], ['gen zimage', `${gen}?model=zimage&width=1280&height=720`, bearer], ['gen default', gen, bearer],
    ['gen models', 'https://gen.pollinations.ai/image/models', bearer],
  ];
  const out = await Promise.all(tries.map(async ([n, u, headers]) => {
    const t = Date.now();
    try {
      const r = await fetch(u, { headers, signal: AbortSignal.timeout(22000) });
      const type = r.headers.get('content-type') || '';
      const body = type.startsWith('image/') ? `${(await r.arrayBuffer()).byteLength} bytes` : (await r.text()).slice(0, n === 'gen models' ? 3000 : 300);
      return [n, r.status, type, Date.now() - t, key ? body.split(key).join('***') : body];
    } catch (e: any) { return [n, e?.name, Date.now() - t]; }
  }));
  return Response.json({ keyKind: key ? key.slice(0, 3) : 'none', out });
}
