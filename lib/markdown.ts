import { marked } from 'marked';
import DOMPurify from 'dompurify';
import { loadCode, loadMath } from './cdn';

const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// Formulas go through untouched: Markdown would otherwise eat backslashes and
// read underscores as italics. Code is skipped so `$HOME` stays code.
const MATH = /(```[\s\S]*?```|`[^`\n]*`)|(\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\\\([\s\S]+?\\\)|(?<![\\$\w])\$(?!\s)[^$\n]+?(?<!\s)\$(?![\d$]))/g;

let hooked = false;
const hook = () => {
  if (hooked) return;
  hooked = true;
  DOMPurify.addHook('afterSanitizeAttributes', (node) => {
    if (node.tagName === 'A') { node.setAttribute('target', '_blank'); node.setAttribute('rel', 'noopener noreferrer'); }
  });
};

// Course text comes from a model, an import or another author, so the HTML is
// always sanitised before it reaches the page.
export const renderMarkdown = (md: unknown): string => {
  hook();
  const src = typeof md === 'string' ? md : md == null ? '' : String(md);
  const math: string[] = [];
  const held = src.replace(MATH, (m, code, tex) => {
    if (code) return code;
    math.push(tex);
    return `%%M${math.length - 1}%%`;
  });
  const html = (marked.parse(held, { gfm: true, breaks: true, async: false }) as string)
    .replace(/%%M(\d+)%%/g, (_, i) => escapeHtml(math[Number(i)]));
  return DOMPurify.sanitize(html, { FORBID_TAGS: ['style', 'form', 'input', 'button', 'textarea', 'select'], FORBID_ATTR: ['style'] });
};

// Formulas and code colours come from two CDN scripts, fetched only for a text
// that needs them. Without them (offline, blocked) the text stays readable.
export const enhance = async (el: HTMLElement | null): Promise<void> => {
  if (!el) return;
  const w = window as any;
  const codes = el.querySelectorAll('pre code:not([data-highlighted])');
  const math = /\$[^$]+\$|\\\(|\\\[/.test(el.textContent || '');
  await Promise.all([
    math && loadMath().then(() => el.isConnected && w.renderMathInElement?.(el, {
      delimiters: [
        { left: '$$', right: '$$', display: true },
        { left: '\\[', right: '\\]', display: true },
        { left: '\\(', right: '\\)', display: false },
        { left: '$', right: '$', display: false },
      ],
      throwOnError: false,
    })),
    codes.length && loadCode().then(() => codes.forEach((c) => c.isConnected && w.hljs?.highlightElement(c))),
  ].map((p) => Promise.resolve(p).catch((e) => console.warn('[markdown]', e?.message || e))));
};
