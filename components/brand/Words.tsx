import React from 'react';
import { isCalm, nb } from '../../lib/b';

// Title that rises word by word.
export const Words: React.FC<{ text: string }> = ({ text }) => (
  <>
    {nb(text).split(' ').map((w, i) => (
      <React.Fragment key={`${i}${w}`}>
        {i > 0 && ' '}
        <span className="bm-wd"><span style={{ ['--n' as any]: i }}>{w}</span></span>
      </React.Fragment>
    ))}
  </>
);

// Text that appears as bricks turning into words.
export const BrickText: React.FC<{ text: string; play?: boolean }> = ({ text, play = true }) => {
  if (!play || isCalm()) return <>{nb(text)}</>;
  return (
    <>
      {nb(text).split(' ').map((w, i) => (
        <React.Fragment key={i}>
          {i > 0 && ' '}
          <span className="bm-br" style={{ ['--n' as any]: Math.min(i, 60) }}>{w}</span>
        </React.Fragment>
      ))}
    </>
  );
};

export const Bricks: React.FC<{ total: number; done: (i: number) => boolean; current?: number; fill?: number }> = ({ total, done, current = -1, fill = 0 }) => (
  <span className="bm-bricks" aria-hidden="true">
    {Array.from({ length: total }, (_, i) => <i key={i} style={{ ['--f' as any]: done(i) ? 1 : i === current ? fill : 0 }} />)}
  </span>
);
