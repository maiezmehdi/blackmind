import React from 'react';
import { b } from '../../lib/b';

// The living logo: ears move on hover and while thinking, the eye blinks.
const Mark: React.FC<{ size?: number; className?: string; think?: boolean }> = ({ size = 32, className = '', think }) => (
  <svg className={`${b(think ? 'mk think' : 'mk')} ${className}`} aria-hidden="true" width={size} height={size} viewBox="0 0 24 24">
    <path className="bm-el" d="M5 2h4v10H5z" />
    <path className="bm-er" d="M11 2h4v10h-4z" />
    <path className="bm-body-p" d="M2 9h20a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H2a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2z" />
    <rect className="bm-eye" x="15" y="15" width="4" height="4" rx="1.2" />
  </svg>
);

export default Mark;
