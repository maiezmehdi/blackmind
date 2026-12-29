import { useSyncExternalStore } from 'react';
import { ContentBlock, Course } from '../../types';
import { uid } from '../../lib/b';
import { flat } from '../../lib/course';
import { buildCourse, ChatTurn, Draft, LessonDraft, Plan, readDraftLesson } from '../../services/courseBuilder';
import { mapBlock, mapLesson } from './courseEdit';
import type { MailPlan } from './Sheets';

export interface Msg { id: string; me?: boolean; text: string; suggestions?: string[]; bad?: boolean; retry?: string; undo?: Course }
export interface Build { phase: 'write' | 'draw'; busy: string[]; done: string[]; failed: string[] }
export interface Session {
  id: string; // the draft id, then the course id
  topic: string;
  auto: boolean;
  lang: string;
  source?: { name: string; text: string };
  msgs: Msg[];
  thinking: boolean;
  draft?: Draft; // the plan as it is being written
  build: Build | null;
  mail: MailPlan | null;
  busy: string[]; // lessons being rewritten
  coverBusy: boolean;
}

// Sessions live outside the page: a course keeps being written while its
// author looks at something else, and the conversation is there on return.
const sessions = new Map<string, Session>();
const controls = new Map<string, AbortController>();
const listeners = new Set<() => void>();
const tell = () => listeners.forEach((f) => f());

export const getSession = (id: string): Session | undefined => sessions.get(id);
export const openSession = (id: string, init: Partial<Session> = {}): Session => {
  const known = sessions.get(id);
  if (known) return known;
  const s: Session = { id, topic: '', auto: false, lang: 'fr', msgs: [], thinking: false, build: null, mail: null, busy: [], coverBusy: false, ...init };
  sessions.set(id, s);
  tell();
  return s;
};
export const patchSession = (id: string, change: Partial<Session> | ((s: Session) => Partial<Session>)): void => {
  const s = sessions.get(id);
  if (!s) return;
  sessions.set(id, { ...s, ...(typeof change === 'function' ? change(s) : change) });
  tell();
};
export const renameSession = (from: string, to: string): void => {
  const s = sessions.get(from);
  if (!s) return;
  sessions.set(to, { ...s, id: to });
  sessions.delete(from);
  tell();
};
export const closeSession = (id: string): void => { controls.get(id)?.abort(); controls.delete(id); sessions.delete(id); tell(); };
export const say = (id: string, msg: Omit<Msg, 'id'>): void => patchSession(id, (s) => ({ msgs: [...s.msgs, { ...msg, id: uid('m-') }] }));
export const history = (s: Session | undefined): ChatTurn[] => (s?.msgs || []).filter((m) => !m.bad && m.text).slice(-10).map((m) => ({ role: m.me ? 'user' : 'assistant', content: m.text }));

const subscribe = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };
export const useSession = (id: string): Session | undefined => useSyncExternalStore(subscribe, () => sessions.get(id));

// The text of the lessons being written changes many times a second: it stays
// apart, so that only the lesson concerned is drawn again.
const drafts = new Map<string, LessonDraft>();
const read = new Map<string, number>();
const showDraft = (lessonId: string, raw: string) => {
  const now = Date.now();
  if (now - (read.get(lessonId) || 0) < 120) return;
  read.set(lessonId, now);
  drafts.set(lessonId, readDraftLesson(raw));
  tell();
};
const dropDraft = (lessonId: string) => { drafts.delete(lessonId); read.delete(lessonId); };
export const useLessonDraft = (lessonId: string): LessonDraft | undefined => useSyncExternalStore(subscribe, () => drafts.get(lessonId));

export const stopBuild = (id: string): void => controls.get(id)?.abort();
export const begin = (id: string): AbortController => { controls.get(id)?.abort(); const c = new AbortController(); controls.set(id, c); return c; };

export interface BuildEnd { course: Course; written: number; failed: number; error?: any; stopped: boolean }

export const runBuild = async (start: Course, plan: Plan, o: {
  lang: string; source?: string; patch: (id: string, f: (c: Course) => Course) => void; finalTitle: string; patience?: number;
}): Promise<BuildEnd> => {
  const id = start.id;
  const ctrl = begin(id);
  let course = start;
  // The same change goes to the store and to a local copy, so the e-mail and
  // the ending work from the finished course wherever the author is.
  const patch = (f: (c: Course) => Course) => { course = f(course); o.patch(id, f); };
  const step = (f: (x: Build) => Partial<Build>) => patchSession(id, (s) => (s.build ? { build: { ...s.build, ...f(s.build) } } : {}));
  patchSession(id, { build: { phase: 'write', busy: [], done: [], failed: [] } });
  try {
    const r = await buildCourse(start, plan, {
      lang: o.lang, source: o.source, signal: ctrl.signal, patience: o.patience,
      onPhase: (phase) => step(() => ({ phase })),
      onLessonStart: (l) => step((x) => ({ busy: [...x.busy, l] })),
      onLessonText: showDraft,
      onLesson: (l, content: ContentBlock[] | null) => {
        if (content) patch((c) => mapLesson(c, l, (x) => ({ ...x, content, pending: false })));
        dropDraft(l);
        step((x) => ({ busy: x.busy.filter((k) => k !== l), [content ? 'done' : 'failed']: [...(content ? x.done : x.failed), l] }));
      },
      onCover: (image) => patch((c) => ({ ...c, image })),
      onBlock: (l, blockId, value) => patch((c) => mapBlock(c, l, blockId, (x) => ({ ...x, value }))),
      onFinal: (content) => patch((c) => {
        const last = c.modules.length - 1;
        return { ...c, modules: c.modules.map((m, i) => (i === last ? { ...m, lessons: [...m.lessons, { id: uid('l-'), title: o.finalTitle, content }] } : m)) };
      }),
    });
    return { course, ...r, stopped: false };
  } catch (e: any) {
    flat(course).forEach((x) => dropDraft(x.lesson.id));
    const written = flat(course).filter((x) => !x.lesson.pending).length;
    if (!ctrl.signal.aborted) console.warn('[course] build stopped:', e?.message || e);
    return { course, written, failed: 0, error: ctrl.signal.aborted ? undefined : e, stopped: ctrl.signal.aborted };
  }
};
