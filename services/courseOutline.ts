import { marked, Token, Tokens } from 'marked';
import { ContentBlock, Course } from '../types';
import { FIGURES } from '../data/figures';
import { questionsOf } from '../lib/course';

// A course flattened into simple pieces that both the PDF and the Word file
// know how to draw.
export interface Run { text: string; bold?: boolean; italic?: boolean; code?: boolean }
export interface Picture { data: string; bytes: Uint8Array; w: number; h: number }
export type Piece =
  | { k: 'h'; text: string }
  | { k: 'p'; runs: Run[]; dim?: boolean }
  | { k: 'li'; runs: Run[]; mark: string; depth: number }
  | { k: 'code'; text: string }
  | { k: 'table'; head: string[]; rows: string[][] }
  | { k: 'bars'; title: string; items: { label: string; value: number }[]; unit: string; note: string }
  | { k: 'img'; pic: Picture; caption: string }
  | { k: 'box'; tone: 'idea' | 'warning' | 'plain'; title: string; body: Piece[] };

const LABELS = {
  fr: { contents: 'Au programme', goals: 'Objectifs', needs: 'Prérequis', module: 'Module', exercise: 'Exercice', solution: 'Solution', quiz: 'Quiz', answer: 'Réponse', cards: 'Fiches', key: 'À retenir', video: 'Vidéo', example: 'Exemple', warning: 'Attention', idea: 'À savoir', date: 'Date', event: 'Événement' },
  en: { contents: 'Contents', goals: 'Goals', needs: 'Before you start', module: 'Module', exercise: 'Exercise', solution: 'Solution', quiz: 'Quiz', answer: 'Answer', cards: 'Cards', key: 'Key points', video: 'Video', example: 'Example', warning: 'Watch out', idea: 'Good to know', date: 'Date', event: 'Event' },
};
export type Labels = typeof LABELS.fr;
export const labelsFor = (c: Course): Labels => (c.language === 'en' ? LABELS.en : LABELS.fr);

const decode = (s: string) => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/<\/?mark>/g, '').replace(/<br\s*\/?>/g, ' ');

const inline = (tokens: Token[] | undefined, base: Omit<Run, 'text'> = {}): Run[] => (tokens || []).flatMap((x: any) => {
  if (x.type === 'strong') return inline(x.tokens, { ...base, bold: true });
  if (x.type === 'em') return inline(x.tokens, { ...base, italic: true });
  if (x.type === 'codespan') return [{ ...base, code: true, text: decode(x.text) }];
  if (x.type === 'br') return [{ ...base, text: ' ' }];
  if (x.type === 'image') return [];
  if (x.tokens) return inline(x.tokens, base);
  return [{ ...base, text: decode(x.text ?? x.raw ?? '') }];
});
export const plain = (r: Run[]) => r.map((x) => x.text).join('');

const fromMarkdown = (md: any): Piece[] => {
  const out: Piece[] = [];
  const walk = (tokens: Token[], depth: number) => tokens.forEach((x: any) => {
    if (x.type === 'heading') out.push({ k: 'h', text: plain(inline(x.tokens)) });
    else if (x.type === 'paragraph' || x.type === 'text') { const runs = inline(x.tokens || [x]); if (plain(runs).trim()) out.push({ k: 'p', runs }); }
    else if (x.type === 'list') (x as Tokens.List).items.forEach((item, i) => {
      const own = item.tokens.filter((y) => y.type !== 'list');
      const runs = own.flatMap((y: any, j) => [...(j ? [{ text: ' ' }] : []), ...inline(y.tokens || [y])]);
      out.push({ k: 'li', runs, mark: x.ordered ? `${(Number(x.start) || 1) + i}.` : '•', depth });
      item.tokens.filter((y) => y.type === 'list').forEach((y) => walk([y], depth + 1));
    });
    else if (x.type === 'code') out.push({ k: 'code', text: x.text });
    else if (x.type === 'table') out.push({ k: 'table', head: x.header.map((c: any) => plain(inline(c.tokens))), rows: x.rows.map((r: any) => r.map((c: any) => plain(inline(c.tokens)))) });
    else if (x.type === 'blockquote') walk(x.tokens, depth);
  });
  walk(marked.lexer(String(md || '')), 0);
  return out;
};
const line = (text: string, o: Omit<Run, 'text'> = {}): Piece => ({ k: 'p', runs: [{ text, ...o }] });
const point = (text: string, mark = '•'): Piece => ({ k: 'li', runs: inline(marked.lexer(text)), mark, depth: 0 });

// Any picture source becomes a JPEG. Pictures that cannot be read are left out.
export const loadPicture = async (src: string, max = 1000): Promise<Picture | null> => {
  let url = src;
  let free = '';
  try {
    if (src.startsWith('fig:')) {
      const svg = FIGURES[src.slice(4)];
      if (!svg) return null;
      const [, w, h] = /viewBox="0 0 (\d+) (\d+)"/.exec(svg) || [];
      const text = svg.replace('<svg ', `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" font-family="Arial, sans-serif" `);
      url = free = URL.createObjectURL(new Blob([text], { type: 'image/svg+xml' }));
    } else if (/^(https?:|\/)/.test(src)) {
      const res = await fetch(src, { signal: AbortSignal.timeout(12000) });
      if (!res.ok) return null;
      url = free = URL.createObjectURL(await res.blob());
    } else if (!src.startsWith('data:image/')) return null;
    const img = new Image();
    await new Promise((ok, no) => { img.onload = ok; img.onerror = no; img.src = url; });
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(img, 0, 0, c.width, c.height);
    const data = c.toDataURL('image/jpeg', 0.78);
    return { data, bytes: Uint8Array.from(atob(data.split(',')[1]), (x) => x.charCodeAt(0)), w: c.width, h: c.height };
  } catch { return null; } finally { if (free) URL.revokeObjectURL(free); }
};

const piecesOf = async (x: ContentBlock, l: Labels): Promise<Piece[]> => {
  const v = x.value;
  if (!v) return [];
  switch (x.type) {
    case 'text': return fromMarkdown(v);
    case 'overview': return [
      ...(v.objectives?.length ? [{ k: 'box', tone: 'idea', title: l.goals, body: v.objectives.map((o: string) => point(o)) } as Piece] : []),
      ...(v.prerequisites?.length ? [{ k: 'box', tone: 'plain', title: l.needs, body: v.prerequisites.map((o: string) => point(o)) } as Piece] : []),
    ];
    case 'insight': return [{ k: 'box', tone: v.kind === 'warning' ? 'warning' : 'idea', title: [l[(v.kind as 'idea') || 'idea'] || l.idea, v.title].filter(Boolean).join(' : '), body: fromMarkdown(v.content) }];
    case 'keypoints': return [{ k: 'box', tone: 'idea', title: v.title || l.key, body: (v.points || []).map((o: string) => point(o)) }];
    case 'steps': return [{ k: 'h', text: v.title || '' }, ...(v.steps || []).flatMap((s: any, i: number): Piece[] => [{ k: 'li', runs: [{ text: s.title, bold: true }], mark: `${i + 1}.`, depth: 0 }, ...fromMarkdown(s.text).map((p): Piece => (p.k === 'p' ? { k: 'li', runs: p.runs, mark: '', depth: 0 } : p))])];
    case 'compare': { const n = Math.max(v.left?.points?.length || 0, v.right?.points?.length || 0); return [{ k: 'h', text: v.title || '' }, { k: 'table', head: [v.left?.title || '', v.right?.title || ''], rows: Array.from({ length: n }, (_, i) => [v.left?.points?.[i] || '', v.right?.points?.[i] || '']) }]; }
    case 'timeline': return [{ k: 'h', text: v.title || '' }, { k: 'table', head: [l.date, l.event], rows: (v.items || []).map((i: any) => [i.date || '', [i.title, i.text].filter(Boolean).join('. ')]) }];
    case 'chart': return v.items?.length ? [{ k: 'bars', title: v.title || '', items: v.items, unit: v.unit || '', note: v.note || '' }] : [];
    case 'cards': return [{ k: 'h', text: v.title || l.cards }, ...(v.cards || []).map((c: any): Piece => ({ k: 'li', runs: [{ text: `${c.front} : `, bold: true }, ...inline(marked.lexer(String(c.back || '')))], mark: '•', depth: 0 }))];
    case 'exercise': { const e = typeof v === 'string' ? { instructions: v } as any : v; return [{ k: 'box', tone: 'plain', title: [l.exercise, e.title].filter(Boolean).join(' : '), body: [...fromMarkdown(e.instructions), ...(e.solution ? [line(l.solution, { bold: true }), ...fromMarkdown(e.solution)] : [])] }]; }
    case 'quiz': return questionsOf(v).map((q, i): Piece => ({
      k: 'box', tone: 'plain', title: `${l.quiz} ${i + 1}. ${q.question}`,
      body: [...q.options.map((o, j) => point(o, `${String.fromCharCode(65 + j)}.`)), { k: 'p', dim: true, runs: [{ text: `${l.answer} : ${String.fromCharCode(65 + q.correctAnswer)}. `, bold: true }, { text: q.explanation || '' }] }],
    }));
    case 'image': { const pic = await loadPicture(String(v)); return pic ? [{ k: 'img', pic, caption: x.caption || '' }] : []; }
    case 'video': { const id = /embed\/([\w-]{11})/.exec(String(v))?.[1]; return id ? [{ k: 'p', dim: true, runs: [{ text: `${l.video} : https://www.youtube.com/watch?v=${id}` }] }] : []; }
    default: return [];
  }
};

export interface OutLesson { title: string; pieces: Piece[] }
export const outline = async (course: Course): Promise<{ title: string; lessons: OutLesson[] }[]> => {
  const l = labelsFor(course);
  return Promise.all(course.modules.map(async (m) => ({
    title: m.title,
    lessons: await Promise.all(m.lessons.filter((x) => !x.pending).map(async (x) => ({
      title: x.title, pieces: (await Promise.all(x.content.map((y) => piecesOf(y, l)))).flat().filter((p) => p.k !== 'h' || p.text),
    }))),
  }))).then((all) => all.filter((m) => m.lessons.length));
};
