import React, { useEffect, useRef } from 'react';
import { b, isCalm, nb } from '../../lib/b';
import Mark from './Mark';

// Full-screen moment when a course is finished or published.
const Party: React.FC<{ title: string; text: string; actions: { label: string; run: () => void }[]; onClose: () => void }> = ({ title, text, actions, onClose }) => {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (!ref.current?.open) ref.current?.showModal(); }, []);
  return (
    <dialog ref={ref} className="bm-party" aria-label={title} onCancel={(e) => { e.preventDefault(); onClose(); }}>
      {!isCalm() && Array.from({ length: 46 }, (_, i) => {
        const a = (i / 46) * 6.283;
        return <i key={i} className="bm-fly" style={{ '--s': `${18 + (i % 5) * 11}px`, '--c': ['#101010', '#2e2e2e', '#8a8a8a', '#101010', '#c9c9c9'][i % 5], '--x': `${Math.cos(a) * (26 + (i % 7) * 7)}vw`, '--y': `${Math.sin(a) * (26 + (i % 6) * 8)}vh`, '--r': `${(i * 47) % 360}deg`, '--d': `${(i % 9) * 22}ms` } as React.CSSProperties} />;
      })}
      <div>
        <Mark size={200} />
        <h2>{nb(title)}</h2>
        <p>{nb(text)}</p>
        <div className="bm-act">{actions.map((x, i) => <button key={x.label} className={b(i ? 'btn soft' : 'btn')} onClick={x.run}>{x.label}</button>)}</div>
      </div>
    </dialog>
  );
};

export default Party;
