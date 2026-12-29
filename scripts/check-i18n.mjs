// Fails when a text used in the code is missing from a language, or when the
// two languages do not hold the same keys.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const flat = (o, p = '') => Object.entries(o).flatMap(([k, v]) => (typeof v === 'object' ? flat(v, `${p}${k}.`) : [`${p}${k}`]));
const read = (l) => new Set(flat(JSON.parse(readFileSync(`locales/${l}.json`, 'utf8'))));
const [fr, en] = [read('fr'), read('en')];
const bad = [...[...fr].filter((k) => !en.has(k)).map((k) => `en: ${k}`), ...[...en].filter((k) => !fr.has(k)).map((k) => `fr: ${k}`)];
const roots = new Set([...fr].map((k) => k.split('.')[0]));
const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : /\.tsx?$/.test(e.name) ? [join(d, e.name)] : []));
const used = new Set();
for (const f of ['pages', 'components', 'store', 'services', 'contexts', 'lib'].flatMap(walk)) {
  const s = readFileSync(f, 'utf8');
  for (const [, k] of s.matchAll(/['"]([a-zA-Z]+(?:\.[a-zA-Z0-9]+)+)['"]/g)) if (roots.has(k.split('.')[0])) { used.add(k); if (!fr.has(k) && !/\.(json|css|js|png|csv)$/.test(k)) bad.push(`${f}: ${k}`); }
  for (const [, k] of s.matchAll(/`([a-zA-Z]+\.[a-zA-Z0-9.]*)\$\{/g)) if (roots.has(k.split('.')[0]) && ![...fr].some((x) => x.startsWith(k))) bad.push(`${f}: ${k}…`);
}
if (bad.length) { console.error(bad.join('\n')); process.exit(1); }
console.log(`${fr.size} texts, both languages complete`);
