import React, { useEffect, useMemo, useRef } from 'react';
import { enhance, renderMarkdown } from '../../lib/markdown';

const Markdown: React.FC<{ text: unknown; small?: boolean }> = React.memo(({ text, small }) => {
  const ref = useRef<HTMLDivElement>(null);
  const html = useMemo(() => renderMarkdown(text), [text]);
  useEffect(() => { enhance(ref.current); }, [html]);
  return <div ref={ref} className={small ? 'bm-md bm-s' : 'bm-md'} dangerouslySetInnerHTML={{ __html: html }} />;
});

export default Markdown;
