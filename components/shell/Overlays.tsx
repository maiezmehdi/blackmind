import React, { useEffect, useLayoutEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { b } from '../../lib/b';
import { useCourseContext } from '../../store/useCourseStore';

// A window built on the native dialog: focus trap, Escape and backdrop included.
export const Sheet: React.FC<{ open: boolean; onClose: () => void; title: string; children: React.ReactNode; className?: string }> = ({ open, onClose, title, children, className }) => {
  const ref = useRef<HTMLDialogElement>(null);
  const { t } = useCourseContext();
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  if (!open) return null;
  return (
    <dialog
      ref={ref}
      className={`${b('sheet')} ${className || ''}`}
      aria-label={title}
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div>
        <button type="button" className={b('sq x')} onClick={onClose} aria-label={t('common.close')}><X size={22} /></button>
        <h2>{title}</h2>
        {children}
      </div>
    </dialog>
  );
};

export const Confirm: React.FC<{ open: boolean; title: string; text?: string; action: string; onClose: () => void; onConfirm: () => void }> = ({ open, title, text, action, onClose, onConfirm }) => {
  const { t } = useCourseContext();
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      {text && <p className="bm-dim">{text}</p>}
      <div className="bm-row">
        <button className={b('btn red')} onClick={() => { onConfirm(); onClose(); }}>{action}</button>
        <button className={b('btn soft')} onClick={onClose}>{t('common.cancel')}</button>
      </div>
    </Sheet>
  );
};

export interface MenuItem { label: string; icon: React.ElementType; run: () => void; bad?: boolean; hidden?: boolean }

// Small menu that opens under the button that called it.
export const Menu: React.FC<{ anchor: HTMLElement | null; onClose: () => void; items: MenuItem[]; label: string; top?: React.ReactNode }> = ({ anchor, onClose, items, label, top }) => {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const d = ref.current;
    if (!d || !anchor) return;
    if (!d.open) d.showModal();
    const r = anchor.getBoundingClientRect();
    const w = d.offsetWidth;
    const h = d.offsetHeight;
    d.style.left = `${Math.max(12, Math.min(r.right - w, window.innerWidth - w - 12))}px`;
    d.style.top = `${Math.max(12, Math.min(r.bottom + 10, window.innerHeight - h - 12))}px`;
  }, [anchor]);
  if (!anchor) return null;
  return (
    <dialog
      ref={ref}
      className={b('menu')}
      aria-label={label}
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      {top}
      {items.filter((i) => !i.hidden).map(({ label: text, icon: Icon, run, bad }) => (
        <button key={text} type="button" className={bad ? 'bm-bad' : ''} onClick={() => { onClose(); run(); }}>
          <Icon size={20} strokeWidth={1.8} />{text}
        </button>
      ))}
    </dialog>
  );
};
