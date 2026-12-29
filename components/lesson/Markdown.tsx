import React, { useEffect, useMemo, useRef } from 'react';
import { enhance, renderMarkdown } from '../../lib/markdown';

const Markdown: React.FC<{ text: unknown; small?: boolean }> = React.memo(({ text, small }) => {
  const ref = useRef<HTMLDivElement>(null);
  const html = useMemo(() => renderMarkdown(text), [text]);
  useEffect(() => {
    enhance(ref.current);
    // The formula and code scripts load after the app on a slow connection.
    const late = () => enhance(ref.current);
    window.addEventListener('load', late);
    return () => window.removeEventListener('load', late);
  }, [html]);
  return <div ref={ref} className={small ? 'bm-md bm-s' : 'bm-md'} dangerouslySetInnerHTML={{ __html: html }} />;
});

export default Markdown;
