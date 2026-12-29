import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import { useCourseContext } from '../../store/useCourseStore';

// Two hand-made illustrations for the cosmology starter course.
const rnd = (s: number) => () => { s = (Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9) | 0; return (s >>> 0) / 2 ** 32; };

const drawings = (): string[] => {
  const r = rnd(5);
  const stars = (n: number, R: number, f: string[]) => Array.from({ length: n }, () => {
    const a = r() * 6.283; const d = Math.sqrt(r()) * R;
    return `<circle cx="${(200 + Math.cos(a) * d).toFixed(1)}" cy="${(200 + Math.sin(a) * d).toFixed(1)}" r="${(r() * 1.7 + 0.6).toFixed(1)}" fill="${f[Math.floor(r() * f.length)]}"/>`;
  }).join('');
  const g = (x: number, y: number, s: number, a: number, c: string) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${s})"><ellipse rx="34" ry="11" fill="${c}" opacity=".45"/><ellipse rx="20" ry="7" fill="${c}"/><circle r="6" fill="#fff"/></g>`;
  let sp = '';
  for (let i = 0; i < 330; i++) {
    const t = (i / 330) * 9.4; const k = (i % 2) * Math.PI; const d = 16 + t * 17 + r() * 16;
    sp += `<circle cx="${(200 + Math.cos(t + k) * d).toFixed(1)}" cy="${(200 + Math.sin(t + k) * d * 0.62).toFixed(1)}" r="${(r() * 2.2 + 0.8).toFixed(1)}" fill="${r() > 0.6 ? '#d9d9d9' : '#9a9a9a'}"/>`;
  }
  const planets: [number, number, string, number][] = [[48, 5, '#8f8f8f', 1], [70, 7, '#c4c4c4', 2.4], [94, 7, '#f5f5f5', 4], [118, 6, '#7d7d7d', 5.4], [150, 15, '#b5b5b5', 0.5], [182, 12, '#9c9c9c', 3.1]];
  return [
    '<circle cx="200" cy="200" r="168" fill="#6e6e6e"/><path d="M96 118c40-46 96-40 112-18s-26 34-20 58-34 30-56 22-54-34-36-62zM214 218c34-20 88-10 96 18s-24 76-56 82-30-30-44-48-22-38 4-52zM262 92c26 4 52 28 56 48s-36 10-48-6-28-46-8-42z" fill="#d6d6d6"/><path d="M200 32a168 168 0 0 1 0 336 214 214 0 0 0 0-336z" fill="#000" opacity=".5"/><path d="M70 176q60-18 128 4M190 300q60 14 104-10" stroke="#fff" stroke-width="13" fill="none" stroke-linecap="round" opacity=".75"/>',
    `<circle cx="200" cy="200" r="26" fill="#fff"/>${planets.map(([R, s, c, a]) => `<circle cx="200" cy="200" r="${R}" fill="none" stroke="#fff" stroke-opacity=".22"/><circle cx="${200 + Math.cos(a) * R}" cy="${200 + Math.sin(a) * R}" r="${s}" fill="${c}"/>`).join('')}`,
    `<ellipse cx="200" cy="200" rx="60" ry="38" fill="#d9d9d9" opacity=".35"/>${sp}<ellipse cx="200" cy="200" rx="22" ry="15" fill="#fff"/>`,
    g(120, 240, 1.9, -24, '#9a9a9a') + g(292, 130, 2.3, 32, '#e2e2e2') + g(270, 286, 1, 10, '#c9c9c9') + [[150, 140], [210, 210], [80, 170], [330, 220], [190, 310], [240, 70]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4" fill="#bdbdbd"/>`).join(''),
    `<circle cx="200" cy="200" r="186" fill="#1d1d1d"/>${stars(420, 178, ['#9a9a9a', '#d9d9d9', '#fff', '#c9c9c9'])}<circle cx="200" cy="200" r="186" fill="none" stroke="#8a8a8a" stroke-width="2"/>`,
  ];
};

const Zoom: React.FC = () => {
  const { t } = useCourseContext();
  const [z, setZ] = useState(0.35);
  const svgs = useMemo(drawings, []);
  const k = Math.round(z);
  return (
    <figure className="bm-bloc">
      <div className="bm-zoom">
        {svgs.map((html, i) => {
          const d = i - z;
          return (
            <svg
              key={i} viewBox="0 0 400 400" aria-hidden="true" dangerouslySetInnerHTML={{ __html: html }}
              style={{ transform: `scale(${9 ** d})`, opacity: Math.max(0, 1 - Math.abs(d) * (d > 0 ? 1.5 : 1.05)), visibility: Math.abs(d) < 1 ? 'visible' : 'hidden' }}
            />
          );
        })}
      </div>
      <figcaption className="bm-in-pad">
        <span className="bm-z-n">{t(`ui.zoom.${k}`)}</span>
        <span className="bm-dim">{t(`ui.zoom.${k}s`)}</span>
        <input
          type="range" min={0} max={4} step={0.01} value={z} aria-label={t('ui.zoom.label')} aria-valuetext={t(`ui.zoom.${k}`)}
          style={{ ['--v' as any]: `${z * 25}%` }} onChange={(e) => setZ(Number(e.target.value))}
        />
      </figcaption>
    </figure>
  );
};

const Film: React.FC = () => {
  const { t } = useCourseContext();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [k, setK] = useState(0);
  const [on, setOn] = useState(false);

  const draw = useCallback((at: number) => {
    const c = canvas.current;
    const g = c?.getContext('2d');
    if (!c || !g) return;
    const w = c.clientWidth; const h = c.clientHeight; const r = Math.min(2, window.devicePixelRatio || 1);
    if (c.width !== Math.round(w * r) || c.height !== Math.round(h * r)) { c.width = Math.round(w * r); c.height = Math.round(h * r); }
    g.setTransform(r, 0, 0, r, 0, 0);
    g.fillStyle = '#0b0b0b';
    g.fillRect(0, 0, w, h);
    const a = 0.16 + at ** 0.8 * 1.25;
    const R = rnd(21);
    for (let i = 0; i < 150; i++) {
      const x = (R() - 0.5) * w * 1.7; const y = (R() - 0.5) * h * 1.7; const s = 3 + R() * 7; const an = R() * 3; const q = R();
      const X = w / 2 + x * a; const Y = h / 2 + y * a;
      if (X < -30 || X > w + 30 || Y < -30 || Y > h + 30) continue;
      g.save(); g.translate(X, Y); g.rotate(an); g.fillStyle = q > 0.5 ? '#e2e2e2' : '#9a9a9a';
      g.globalAlpha = 0.35; g.beginPath(); g.ellipse(0, 0, s * 2, s * 0.8, 0, 0, 7); g.fill();
      g.globalAlpha = 1; g.beginPath(); g.ellipse(0, 0, s * 0.8, s * 0.4, 0, 0, 7); g.fill(); g.restore();
    }
    const p = [[-0.15, -0.1], [0.17, 0.08]].map(([x, y]) => [w / 2 + x * w * a, h / 2 + y * h * a]);
    g.strokeStyle = '#fff'; g.lineWidth = 2; g.setLineDash([3, 7]);
    g.beginPath(); g.moveTo(p[0][0], p[0][1]); g.lineTo(p[1][0], p[1][1]); g.stroke(); g.setLineDash([]);
    p.forEach(([x, y]) => { g.fillStyle = '#fff'; g.beginPath(); g.roundRect(x - 9, y - 9, 18, 18, 5); g.fill(); });
  }, []);

  useEffect(() => { draw(k); }, [k, draw]);
  const now = useRef(k);
  now.current = k;
  useEffect(() => {
    const ro = new ResizeObserver(() => draw(now.current));
    if (canvas.current) ro.observe(canvas.current);
    return () => ro.disconnect();
  }, [draw]);
  useEffect(() => {
    if (!on) return;
    let id = 0; let last = performance.now();
    const tick = (time: number) => {
      const next = Math.min(1, now.current + (time - last) / 15000);
      last = time;
      setK(next);
      if (next >= 1) setOn(false); else id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [on]);

  const toggle = () => { if (!on && k >= 1) setK(0); setOn(!on); };
  return (
    <figure className="bm-bloc">
      <div className={on ? 'bm-vid bm-on' : 'bm-vid'}>
        <canvas ref={canvas} />
        <span className="bm-cap">{k < 0.02 ? '' : t(k < 0.35 ? 'ui.film.a' : k < 0.7 ? 'ui.film.b' : 'ui.film.c')}</span>
        <button className="bm-play" onClick={toggle} aria-label={on ? t('ui.pause') : t('ui.play')}>{on ? <Pause size={40} fill="currentColor" /> : <Play size={40} fill="currentColor" />}</button>
      </div>
      <figcaption className="bm-in-pad">
        <input type="range" min={0} max={1} step={0.001} value={k} aria-label={t('ui.film.position')} style={{ ['--v' as any]: `${k * 100}%` }} onChange={(e) => setK(Number(e.target.value))} />
      </figcaption>
    </figure>
  );
};

const Widget: React.FC<{ name: string }> = ({ name }) => (name === 'zoom' ? <Zoom /> : name === 'film' ? <Film /> : null);
export default Widget;
