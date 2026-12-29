import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BarChart2, Briefcase, Compass, Crown, Home, Layers, Search, Settings } from 'lucide-react';
import { useCourseContext } from '../../store/useCourseStore';
import { b } from '../../lib/b';
import { flat } from '../../lib/course';
import { startDraft } from '../../lib/draft';
import Art from '../brand/Art';
import Mark from '../brand/Mark';
import { useShell } from './ShellContext';

const low = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

interface Hit { key: string; title: string; sub: string; thumb: React.ReactNode; run: () => void }

// One field to find a course, jump to a page, or start a new course.
const Palette: React.FC = () => {
  const { courses, marketplaceCourses, openCourse, t } = useCourseContext();
  const { paletteOpen, setPaletteOpen, go } = useShell();
  const ref = useRef<HTMLDialogElement>(null);
  const [q, setQ] = useState('');
  const [at, setAt] = useState(0);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (!document.querySelector('dialog[open]')) setPaletteOpen(true);
      }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [setPaletteOpen]);

  useEffect(() => {
    const d = ref.current;
    if (paletteOpen) { setQ(''); setAt(0); if (d && !d.open) d.showModal(); }
    else if (d?.open) d.close();
  }, [paletteOpen]);

  const hits = useMemo<Hit[]>(() => {
    if (!paletteOpen) return [];
    const n = low(q.trim());
    const pages: [string, string, React.ElementType][] = [
      ['/', t('ui.nav.home'), Home], ['/courses', t('ui.nav.courses'), Layers], ['/marketplace', t('ui.nav.explore'), Compass],
      ['/progress', t('ui.nav.progress'), BarChart2], ['/workspaces', t('nav.workspaces'), Briefcase], ['/settings', t('nav.settings'), Settings], ['/pricing', t('nav.pricing'), Crown],
    ];
    const owned = new Set(courses.map((c) => c.title));
    const list = [...courses, ...marketplaceCourses.filter((c) => !owned.has(c.title))].map<Hit>((c) => ({
      key: c.id, title: c.title, sub: t('ui.lessonCount', { n: flat(c).length }),
      thumb: <Art course={c} />, run: () => go(`/learn/${openCourse(c)}`),
    }));
    const out = [
      ...list,
      ...pages.map<Hit>(([to, title, Icon]) => ({ key: to, title, sub: t('ui.goTo'), thumb: <Icon size={22} strokeWidth={1.8} />, run: () => go(to) })),
    ].filter((h) => low(h.title).includes(n)).slice(0, 7);
    if (q.trim()) out.push({ key: 'new', title: t('ui.createNamed', { q: q.trim() }), sub: t('ui.createNow'), thumb: <Mark size={24} />, run: () => go(startDraft({ text: q.trim() })) });
    return out;
  }, [paletteOpen, q, courses, marketplaceCourses, openCourse, go, t]);

  useEffect(() => { ref.current?.querySelector('.bm-sel')?.scrollIntoView({ block: 'nearest' }); }, [at]);
  const pick = (i: number) => { const h = hits[i]; if (!h) return; setPaletteOpen(false); h.run(); };

  return (
    <dialog
      ref={ref}
      className={b('pal')}
      aria-label={t('ui.find')}
      onClose={() => setPaletteOpen(false)}
      onMouseDown={(e) => { if (e.target === e.currentTarget) setPaletteOpen(false); }}
    >
      <header>
        <Search size={24} strokeWidth={1.8} />
        <label className="bm-sr" htmlFor="bm-q">{t('ui.find')}</label>
        <input
          id="bm-q"
          value={q}
          autoComplete="off"
          placeholder={t('ui.findPlaceholder')}
          onChange={(e) => { setQ(e.target.value); setAt(0); }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); setAt((at + (e.key === 'ArrowDown' ? 1 : -1) + hits.length) % Math.max(1, hits.length)); }
            if (e.key === 'Enter') { e.preventDefault(); pick(at); }
          }}
        />
      </header>
      <ul>
        {hits.map((h, i) => (
          <li key={h.key}>
            <button className={i === at ? 'bm-sel' : ''} onClick={() => pick(i)} onMouseMove={() => i !== at && setAt(i)}>
              <span className="bm-th">{h.thumb}</span><span>{h.title}<span>{h.sub}</span></span>
            </button>
          </li>
        ))}
      </ul>
    </dialog>
  );
};

export default Palette;
