// Three libraries that few pages need. Each is fetched the first time a page
// shows a formula, a piece of code or a 3D model, not on every visit.
const KATEX = 'https://cdn.jsdelivr.net/npm/katex@0.16.9/dist/';
const HLJS = 'https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.9.0/';

const add = (tag: 'script' | 'link', attrs: Record<string, string>): Promise<void> => new Promise((resolve, reject) => {
  const el = document.createElement(tag);
  Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
  el.onload = () => resolve();
  el.onerror = () => { el.remove(); reject(new Error(`${attrs.src || attrs.href} not loaded`)); };
  document.head.append(el);
});

const loads = new Map<string, Promise<void>>();
const once = (name: string, load: () => Promise<unknown>): Promise<void> => {
  const known = loads.get(name);
  if (known) return known;
  const p = load().then(() => undefined);
  p.catch(() => loads.delete(name)); // offline: try again next time
  loads.set(name, p);
  return p;
};

export const loadMath = () => once('math', async () => {
  add('link', { rel: 'stylesheet', href: `${KATEX}katex.min.css`, integrity: 'sha384-n8MVd4RsNIU0tAv4ct0nTaAbDJwPJzDEaqSD1odI+WdtXRGWt2kTvGFasHpSy3SV', crossorigin: 'anonymous' }).catch(() => {});
  await add('script', { src: `${KATEX}katex.min.js`, integrity: 'sha384-XjKyOOlGwcjNTAIQHIpgOno0Hl1YQqzUOEleOLALmuqehneUG+vnGctmUb0ZY0l8', crossorigin: 'anonymous' });
  await add('script', { src: `${KATEX}contrib/auto-render.min.js`, integrity: 'sha384-+VBxd3r6XgURycqtZ117nYw44OOcIax56Z4dCRWbxyPt0Koah1uHoK0o4+/RRE05', crossorigin: 'anonymous' });
});
export const loadCode = () => once('code', async () => {
  add('link', { rel: 'stylesheet', href: `${HLJS}styles/github-dark.min.css` }).catch(() => {});
  await add('script', { src: `${HLJS}highlight.min.js` });
});
export const loadModelViewer = () => once('3d', () => add('script', { type: 'module', src: 'https://ajax.googleapis.com/ajax/libs/model-viewer/4.0.0/model-viewer.min.js' }));
