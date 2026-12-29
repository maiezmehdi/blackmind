import React, { useEffect, useMemo, useState } from 'react';
import { Course } from '../../types';
import { hash } from '../../lib/course';

// Greys only: colour in Blackmind is reserved for the automated mode.
const PAL = ['#161616', '#f5f5f5', '#6b6b6b', '#2e2e2e'];

// Studio renders shipped with the app (public/covers).
const DRAWN = ['cosmos', 'photo', 'python', 'nego', 'cell'];
const SPARE = ['blocs', 'arches', 'escalier', 'pile'];
export const coverUrl = (c: Pick<Course, 'id' | 'title' | 'image'>): string => {
  const src = c.image || '';
  if (src.startsWith('art:')) return `/covers/${DRAWN.includes(src.slice(4)) ? src.slice(4) : SPARE[0]}.webp`;
  if (src && !src.startsWith('seed:')) return src;
  return `/covers/${SPARE[hash(src || c.title || c.id) % SPARE.length]}.webp`;
};

const rnd = (seed: number) => () => {
  seed = (Math.imul(seed ^ (seed >>> 15), 2246822519) + 0x9e3779b9) | 0;
  return (seed >>> 0) / 2 ** 32;
};

// Block-built picture, different for each seed. Also what shows when a remote
// picture fails to load, so a cover is never a broken image.
export const BlockArt: React.FC<{ seed: number; still?: boolean }> = React.memo(({ seed, still }) => {
  const cells = useMemo(() => {
    const r = rnd((seed % 100000) * 7919 + 13);
    const used = new Set<string>();
    const out: React.CSSProperties[] = [];
    for (let y = 1; y <= 6; y++) for (let x = 1; x <= 12; x++) {
      if (used.has(`${x},${y}`)) continue;
      const k = r();
      if (k < 0.36) continue;
      const w = Math.min(k > 0.86 ? 4 : k > 0.62 ? 2 : 1, 13 - x);
      const h = Math.min(k > 0.8 ? 3 : k > 0.5 ? 2 : 1, 7 - y);
      const spots: string[] = [];
      for (let a = 0; a < w; a++) for (let c = 0; c < h; c++) spots.push(`${x + a},${y + c}`);
      if (spots.some((s) => used.has(s))) continue;
      spots.forEach((s) => used.add(s));
      out.push({
        gridArea: `${y}/${x}/span ${h}/span ${w}`,
        borderRadius: r() > 0.72 ? '50%' : 8,
        ['--c' as any]: PAL[1 + Math.floor(r() * 3)],
        ['--n' as any]: out.length,
      });
    }
    return out;
  }, [seed]);
  return (
    <span className={still === false ? '' : 'bm-still'} style={{ display: 'block', width: '100%', height: '100%' }}>
      <span className="bm-gen" style={{ ['--g0' as any]: PAL[0] }}>{cells.map((s, i) => <i key={i} style={s} />)}</span>
    </span>
  );
});

const Art: React.FC<{ course: Pick<Course, 'id' | 'title' | 'image'>; alt?: string }> = ({ course, alt = '' }) => {
  const [bad, setBad] = useState(false);
  const src = coverUrl(course);
  useEffect(() => setBad(false), [src]);
  if (bad) return <BlockArt seed={hash(course.title || course.id)} still />;
  return <img src={src} alt={alt} onError={() => setBad(true)} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />;
};

export default Art;
