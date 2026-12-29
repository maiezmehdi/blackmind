import React, { useCallback, useEffect, useId, useLayoutEffect, useRef } from 'react';
import { ArrowUp, Mic, Square } from 'lucide-react';
import { b, isCalm } from '../../lib/b';
import { useCourseContext } from '../../store/useCourseStore';
import { useDictation } from './useDictation';

interface Props {
  place: 'home' | 'dock';
  value: string;
  onChange: (v: string) => void;
  onSubmit: () => void;
  label: string;
  placeholder: string;
  sendLabel: string;
  auto?: boolean;
  busy?: boolean;
  children?: React.ReactNode;
}

// The input is the logo: a block with two ears that tap while you type, and
// an eye that becomes the send button.
const Composer: React.FC<Props> = ({ place, value, onChange, onSubmit, label, placeholder, sendLabel, auto, busy, children }) => {
  const id = useId();
  const { t, language } = useCourseContext();
  const box = useRef<HTMLTextAreaElement>(null);
  const eye = useRef<HTMLButtonElement>(null);
  const ears = useRef<(HTMLElement | null)[]>([]);
  const beat = useRef(0);
  const last = useRef(value);
  const mic = useDictation(language, onChange);

  const fit = useCallback(() => {
    const el = box.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, []);

  useLayoutEffect(() => {
    fit();
    const typed = value.length - last.current.length;
    last.current = value;
    if (!typed || isCalm()) return;
    for (let k = 0; k < Math.min(4, Math.max(1, typed)); k++) {
      setTimeout(() => {
        beat.current ^= 1;
        ears.current[beat.current]?.animate([{ transform: 'none' }, { transform: 'scaleY(.62)' }, { transform: 'none' }], { duration: 260, easing: 'ease-out' });
      }, k * 90);
    }
  }, [value, fit]);

  useEffect(() => {
    document.fonts?.ready.then(fit);
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, [fit]);

  // The eye follows the pointer until there is something to send.
  const ready = !!value.trim();
  useEffect(() => {
    const el = eye.current;
    if (place !== 'home' || !el) return;
    const set = (x: number, y: number) => { el.style.setProperty('--ex', `${x}px`); el.style.setProperty('--ey', `${y}px`); };
    if (ready || isCalm()) { set(0, 0); return; }
    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const r = el.getBoundingClientRect();
      const x = e.clientX - r.left - r.width / 2;
      const y = e.clientY - r.top - r.height / 2;
      const d = Math.hypot(x, y) || 1;
      const k = Math.min(12, d / 14);
      set((x / d) * k, (y / d) * k);
    };
    window.addEventListener('pointermove', move);
    return () => window.removeEventListener('pointermove', move);
  }, [ready, place]);

  const send = () => {
    if (busy) return;
    if (!ready) { box.current?.focus(); return; }
    if (mic.on) mic.toggle('');
    onSubmit();
  };

  const micButton = mic.supported && (
    <button
      type="button"
      className={place === 'home' ? b('pill') : b('pill micd')}
      onClick={() => mic.toggle(value)}
      aria-pressed={mic.on}
      aria-label={mic.on ? t('ui.dictateStop') : t('ui.dictate')}
    >
      {mic.on ? <Square size={18} fill="currentColor" /> : <Mic size={20} strokeWidth={1.8} />}
      {place === 'home' && <span className="bm-o">{mic.on ? t('ui.listening') : t('ui.dictate')}</span>}
    </button>
  );

  return (
    <form
      className={b(`comp ${auto ? 'auto' : ''}`)}
      onSubmit={(e) => { e.preventDefault(); send(); }}
    >
      <i className="bm-ear" ref={(el) => { ears.current[0] = el; }} />
      <i className="bm-ear" ref={(el) => { ears.current[1] = el; }} />
      <div className="bm-body">
        <label className="bm-sr" htmlFor={id}>{label}</label>
        <textarea
          id={id}
          ref={box}
          rows={place === 'home' ? 2 : 1}
          value={value}
          placeholder={placeholder}
          data-composer={place}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); }
          }}
        />
        {place === 'home' ? (
          <>
            <div className="bm-row">{children}{micButton}</div>
            <button ref={eye} className={b(`eye-b ${ready ? 'on' : ''}`)} aria-label={sendLabel} disabled={busy}><ArrowUp size={30} strokeWidth={2} /></button>
          </>
        ) : (
          <span className="bm-end-row">
            {micButton}
            <button ref={eye} className={b(`eye-b ${ready ? 'on' : ''}`)} aria-label={sendLabel} disabled={busy}><ArrowUp size={28} strokeWidth={2} /></button>
          </span>
        )}
      </div>
    </form>
  );
};

export default Composer;
