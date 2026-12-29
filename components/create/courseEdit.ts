import { BlockType, ContentBlock, Course, Lesson, Module } from '../../types';
import { uid } from '../../lib/b';
import { flat } from '../../lib/course';

// Pure course edits. Each returns a new course, which makes undo a matter of
// keeping the previous one.
export const mapLesson = (c: Course, id: string, f: (l: Lesson) => Lesson): Course => ({
  ...c, modules: c.modules.map((m) => (m.lessons.some((l) => l.id === id) ? { ...m, lessons: m.lessons.map((l) => (l.id === id ? f(l) : l)) } : m)),
});
export const mapBlock = (c: Course, lessonId: string, blockId: string, f: (b: ContentBlock) => ContentBlock): Course =>
  mapLesson(c, lessonId, (l) => ({ ...l, content: l.content.map((x) => (x.id === blockId ? f(x) : x)) }));
export const mapModule = (c: Course, id: string, f: (m: Module) => Module): Course => ({ ...c, modules: c.modules.map((m) => (m.id === id ? f(m) : m)) });
export const dropLesson = (c: Course, id: string): Course => ({ ...c, modules: c.modules.map((m) => ({ ...m, lessons: m.lessons.filter((l) => l.id !== id) })) });
export const dropModule = (c: Course, id: string): Course => ({ ...c, modules: c.modules.filter((m) => m.id !== id) });

export const newLesson = (title: string, goal?: string): Lesson => ({ id: uid('l-'), title, goal, content: [], pending: !!goal });
export const newModule = (title: string, lessons: Lesson[]): Module => ({ id: uid('m-'), title, lessons });

export const insertLesson = (c: Course, moduleId: string, lesson: Lesson, at?: number): Course =>
  mapModule(c, moduleId, (m) => { const l = [...m.lessons]; l.splice(at ?? l.length, 0, lesson); return { ...m, lessons: l }; });

// Move by position in the whole course; the lesson joins the module it lands in.
export const moveLesson = (c: Course, from: number, to: number, step = false): Course => {
  const all = flat(c);
  const item = all[from]; const target = all[to];
  if (!item || !target || from === to) return c;
  const out = dropLesson(c, item.lesson.id);
  const mod = out.modules.find((m) => m.id === target.module.id)!;
  let at = mod.lessons.findIndex((l) => l.id === target.lesson.id) + (to > from ? 1 : 0);
  if (step && target.module.id !== item.module.id) at = to > from ? 0 : mod.lessons.length;
  return insertLesson(out, mod.id, item.lesson, at);
};

export const moveBlock = (l: Lesson, id: string, by: number): Lesson => {
  const i = l.content.findIndex((x) => x.id === id); const j = i + by;
  if (i < 0 || j < 0 || j >= l.content.length) return l;
  const content = [...l.content];
  content.splice(j, 0, content.splice(i, 1)[0]);
  return { ...l, content };
};

// Undo, without losing the pictures that arrived in the meantime.
export const goBack = (before: Course, now: Course): Course => {
  const late = new Map(flat(now).flatMap(({ lesson }) => lesson.content.map((x) => [x.id, x.value] as const)));
  const waiting = (x: ContentBlock) => (x.type === 'image' && !x.value) || (x.type === 'video' && !!x.value?.query);
  return {
    ...before,
    image: before.image?.startsWith('seed:') ? now.image : before.image,
    modules: before.modules.map((m) => ({ ...m, lessons: m.lessons.map((l) => ({ ...l, content: l.content.map((x) => (waiting(x) && late.get(x.id) ? { ...x, value: late.get(x.id) } : x)) })) })),
  };
};

export const BLANK: Partial<Record<BlockType, any>> = {
  text: '',
  image: '',
  video: '',
  ar: '',
  quiz: { questions: [{ question: '', options: ['', '', ''], correctAnswer: 0, explanation: '' }] },
  exercise: { title: '', instructions: '', solution: '' },
  insight: { kind: 'idea', title: '', content: '' },
  keypoints: { title: '', points: ['', '', ''] },
  steps: { title: '', steps: [{ title: '', text: '' }, { title: '', text: '' }] },
  compare: { title: '', left: { title: '', points: ['', ''] }, right: { title: '', points: ['', ''] } },
  timeline: { title: '', items: [{ date: '', title: '', text: '' }, { date: '', title: '', text: '' }] },
  chart: { title: '', unit: '%', items: [{ label: '', value: 0 }, { label: '', value: 0 }], note: '' },
  cards: { title: '', cards: [{ front: '', back: '' }, { front: '', back: '' }] },
};
