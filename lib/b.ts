// Shorthand for the design-layer classes: b('btn soft') → "bm-btn bm-soft".
export const b = (s: string): string => s.split(/\s+/).filter(Boolean).map((x) => `bm-${x}`).join(' ');

// Short unique id for courses, lessons and blocks.
export const uid = (p = ''): string => p + Math.random().toString(36).slice(2, 11);

// French typography: keep double punctuation attached to its word.
export const nb = (s: string): string => String(s ?? '').replace(/ ([:;!?»])/g, '\u00a0$1').replace(/« /g, '«\u00a0');

export const isCalm = (): boolean =>
  typeof window !== 'undefined' &&
  (window.matchMedia('(prefers-reduced-motion: reduce)').matches || document.body.classList.contains('reduce-motion'));
