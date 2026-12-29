import { ContentBlock, Course, Lesson, Module, QuizQuestion } from '../types';

export interface FlatLesson { lesson: Lesson; module: Module; mi: number; li: number }

export const flat = (c: Pick<Course, 'modules'> | null | undefined): FlatLesson[] =>
  (c?.modules || []).flatMap((module, mi) => (module.lessons || []).map((lesson, li) => ({ lesson, module, mi, li })));

// Courses saved by earlier versions only hold a percentage: read it as "the
// first n lessons are done".
export const doneIds = (c: Course): Set<string> => {
  const all = flat(c);
  if (Array.isArray(c.completed)) {
    const known = new Set(all.map((x) => x.lesson.id));
    return new Set(c.completed.filter((id) => known.has(id)));
  }
  const n = Math.floor(((c.progress || 0) / 100) * all.length + 0.001);
  return new Set(all.slice(0, n).map((x) => x.lesson.id));
};

export const withDone = (c: Course, ids: Set<string>): Course => {
  const total = flat(c).length;
  return { ...c, completed: [...ids], progress: total ? Math.round((ids.size / total) * 100) : 0 };
};

export const resumeIndex = (c: Course): number => {
  const all = flat(c);
  const done = doneIds(c);
  if (done.size && done.size >= all.length) return 0;
  const last = all.findIndex((x) => x.lesson.id === c.lastLessonId);
  if (last >= 0 && !done.has(all[last].lesson.id)) return last;
  const next = all.findIndex((x) => !done.has(x.lesson.id));
  return next < 0 ? 0 : next;
};

const clean = (q: any): QuizQuestion | null => {
  const options = Array.isArray(q?.options) ? q.options.map((o: any) => String(typeof o === 'object' ? o?.text ?? '' : o)).filter(Boolean) : [];
  if (!q?.question || options.length < 2) return null;
  let ok = Number(q.correctAnswer);
  // Some models answer with the text of the option instead of its index.
  if (!Number.isInteger(ok)) ok = options.indexOf(String(q.correctAnswer));
  if (ok < 0 || ok >= options.length) return null;
  return { question: String(q.question), options, correctAnswer: ok, explanation: q.explanation ? String(q.explanation) : undefined };
};

// A quiz block holds one question (older courses) or several.
export const questionsOf = (value: any): QuizQuestion[] =>
  (Array.isArray(value?.questions) ? value.questions : [value]).map(clean).filter(Boolean) as QuizQuestion[];

// Every readable string of a block, for reading time, search and the AI outline.
export const blockText = (block: ContentBlock): string => {
  const out: string[] = [];
  const walk = (v: any) => {
    if (typeof v === 'string') { if (!/^(https?:|data:|blob:)/.test(v)) out.push(v); }
    else if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === 'object') Object.values(v).forEach(walk);
  };
  if (block.type === 'image' || block.type === 'ar') return block.caption || '';
  walk(block.value);
  return out.join(' ');
};

export const wordsIn = (l: Lesson): number =>
  (l.content || []).reduce((n, x) => n + blockText(x).split(/\s+/).filter(Boolean).length, 0);

export const minutesFor = (l: Lesson): number => {
  const extra = (l.content || []).reduce((n, x) => n + (x.type === 'video' ? 4 : x.type === 'exercise' ? 4 : x.type === 'quiz' ? 1 : 0), 0);
  return Math.max(1, Math.round(wordsIn(l) / 180) + extra);
};

export const hash = (s: string): number => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
};
