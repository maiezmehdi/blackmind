import React from 'react';
import { b } from '../../lib/b';

export interface Floor { label: string; p: number }

// The build moment: the logo fills up, one floor per lesson (or module), then
// the two ears, then the eye opens.
const Tower: React.FC<{ floors: Floor[]; ears: [number, number]; end?: boolean; auto?: boolean }> = ({ floors, ears, end, auto }) => (
  <div className={b(`tower ${auto ? 'auto' : ''} ${end ? 'end' : ''}`)} aria-hidden="true">
    <i className="bm-te" style={{ ['--p' as any]: ears[0] }} />
    <i className="bm-te bm-b" style={{ ['--p' as any]: ears[1] }} />
    <div className="bm-tb">
      {floors.map((f, i) => (
        <div key={i} className={b(`tr ${f.p > 0 ? 'in' : ''}`)} style={{ ['--p' as any]: f.p }}><span>{f.label}</span></div>
      ))}
      <b />
    </div>
  </div>
);

export default Tower;
