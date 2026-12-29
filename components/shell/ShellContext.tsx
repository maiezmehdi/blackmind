import React, { createContext, useCallback, useContext, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate, useNavigationType } from 'react-router-dom';
import { isCalm } from '../../lib/b';
import { readJson, writeJson } from '../../lib/storage';

interface Toast { text: string; undo?: () => void; key: number }
interface ShellValue {
  go: (to: string, from?: HTMLElement | null) => void;
  toast: (text: string, undo?: () => void) => void;
  currentToast: Toast | null;
  hideToast: () => void;
  slot: HTMLElement | null;
  setSlot: (el: HTMLElement | null) => void;
  claimed: boolean;
  claim: (on: boolean) => void;
  paletteOpen: boolean;
  setPaletteOpen: (on: boolean) => void;
  newCourse: () => void;
  panel: Panel;
  folded: boolean;
  fold: (on: boolean) => void;
}

// What the panel button folds: the conversation while creating, the lesson list
// while reading, the navigation bar elsewhere. Each choice is remembered.
export type Panel = 'comp' | 'play' | 'nav';
const PANELS: Panel[] = ['comp', 'play', 'nav'];
const FOLDED = 'blackmind_folded';

const Ctx = createContext<ShellValue | null>(null);
const wide = (path: string) => /^\/(create|learn)/.test(path);

export const ShellProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const kind = useNavigationType();
  const arrived = useRef<(() => void) | null>(null);
  const scrolls = useRef(new Map<string, number>());
  const path = useRef(location.pathname);
  const [currentToast, setToast] = useState<Toast | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const [claims, setClaims] = useState(0);
  const [paletteOpen, setPaletteOpen] = useState(false);

  const [folds, setFolds] = useState<Partial<Record<Panel, boolean>>>(() => readJson(FOLDED, {}));
  const panel: Panel = /^\/create/.test(location.pathname) ? 'comp' : /^\/learn/.test(location.pathname) ? 'play' : 'nav';
  const folded = !!folds[panel];
  const fold = useCallback((on: boolean) => setFolds((f) => { if (!!f[panel] === on) return f; const next = { ...f, [panel]: on }; writeJson(FOLDED, next); return next; }), [panel]);
  useLayoutEffect(() => { PANELS.forEach((p) => document.body.classList.toggle(`bm-mini-${p}`, p === panel && folded)); }, [panel, folded]);

  // Back returns to where you were; any other move starts at the top.
  useLayoutEffect(() => {
    const stay = kind === 'REPLACE' && path.current === location.pathname;
    path.current = location.pathname;
    if (!stay) window.scrollTo({ top: kind === 'POP' ? scrolls.current.get(location.key) || 0 : 0, behavior: 'instant' as ScrollBehavior });
    const key = location.key;
    const save = () => scrolls.current.set(key, window.scrollY);
    window.addEventListener('scroll', save, { passive: true });
    arrived.current?.();
    arrived.current = null;
    return () => window.removeEventListener('scroll', save);
  }, [location.key, location.pathname, kind]);

  const hideToast = useCallback(() => { clearTimeout(timer.current); setToast(null); }, []);
  const toast = useCallback((text: string, undo?: () => void) => {
    clearTimeout(timer.current);
    setToast({ text, undo, key: Date.now() });
    timer.current = setTimeout(() => setToast(null), undo ? 6500 : 4200);
  }, []);

  // Pages slide into each other, and a clicked cover travels to the lesson.
  const go = useCallback((to: string, from?: HTMLElement | null) => {
    const doc = document as any;
    if (!doc.startViewTransition || isCalm() || document.hidden) { navigate(to); return; }
    const root = document.documentElement;
    root.classList.toggle('bm-same', wide(to) === wide(path.current) && !wide(to));
    if (from) from.style.viewTransitionName = 'cover';
    let target: HTMLElement | null = null;
    const vt = doc.startViewTransition(() => {
      if (from) from.style.viewTransitionName = '';
      return new Promise<void>((done) => {
        const end = () => {
          target = from ? document.querySelector<HTMLElement>('[data-cover]') : null;
          if (target) target.style.viewTransitionName = 'cover';
          done();
        };
        arrived.current = end;
        navigate(to);
        setTimeout(done, 700);
      });
    });
    vt.ready?.catch(() => {});
    vt.finished.catch(() => {}).finally(() => {
      root.classList.remove('bm-same');
      if (target) target.style.viewTransitionName = '';
    });
  }, [navigate]);

  // Every "new course" button leads to the same place: the home composer.
  const newCourse = useCallback(() => {
    const focus = () => document.querySelector<HTMLTextAreaElement>('[data-composer=home]')?.focus({ preventScroll: true });
    if (path.current === '/') { window.scrollTo({ top: 0, behavior: isCalm() ? 'instant' as ScrollBehavior : 'smooth' }); focus(); return; }
    go('/');
    setTimeout(focus, 750);
  }, [go]);

  const claim = useCallback((on: boolean) => setClaims((n) => n + (on ? 1 : -1)), []);

  const value = useMemo<ShellValue>(() => ({
    go, toast, currentToast, hideToast, slot, setSlot, claimed: claims > 0, claim, paletteOpen, setPaletteOpen, newCourse, panel, folded, fold,
  }), [newCourse, panel, folded, fold, go, toast, currentToast, hideToast, slot, claims, claim, paletteOpen]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
};

export const useShell = (): ShellValue => {
  const v = useContext(Ctx);
  if (!v) throw new Error('useShell must be used within ShellProvider');
  return v;
};

// A page takes over the floating bar: the chat box while creating, the lesson
// controls while reading.
export const DockSlot: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { slot, claim } = useShell();
  useLayoutEffect(() => { claim(true); return () => claim(false); }, [claim]);
  return slot ? createPortal(children, slot) : null;
};
