import React, { useEffect, useState } from 'react';
import { ArrowRight, Check, Loader2 } from 'lucide-react';
import { Course, Lesson } from '../../types';
import { useCourseContext } from '../../store/useCourseStore';
import { b, nb } from '../../lib/b';
import { flat, minutesFor } from '../../lib/course';
import Art from '../brand/Art';
import Mark from '../brand/Mark';
import { Session, useLessonDraft } from './session';

type State = 'wait' | 'write' | 'done' | 'failed';

const Row: React.FC<{ id: string; title: string; lesson?: Lesson; state: State; onRead: () => void }> = ({ id, title, lesson, state, onRead }) => {
  const { t } = useCourseContext();
  const draft = useLessonDraft(state === 'write' ? id : '');
  const head = (
    <>
      <span className="bm-lt-live">{nb(title)}</span>
      <span className="bm-lesmeta">{state === 'write' ? t('ui.writing') : state === 'done' && lesson ? t('ui.minutes', { n: minutesFor(lesson) }) : state === 'failed' ? t('ui.toWrite') : ''}</span>
      {state === 'write' && <Loader2 size={20} className="bm-spin" />}
      {state === 'done' && <ArrowRight size={20} />}
    </>
  );
  return (
    <div className={b(`les live s-${state}`)}>
      <div className="bm-lh">
        <span className="bm-tick" aria-hidden="true">{state === 'done' && <Check size={18} strokeWidth={2.6} />}</span>
        {state === 'done' ? <button className="bm-open" onClick={onRead}>{head}</button> : <div className="bm-open">{head}</div>}
      </div>
      {/* The lesson as it is being written: its last lines, and what it holds so far. */}
      <div className={b(`flow ${draft?.text ? 'on' : ''}`)} aria-hidden="true">
        <div>
          <div className="bm-lines"><p>{draft?.text}</p></div>
          <div className="bm-parts">{draft?.types.map((x) => <span key={x}>{t(`ui.type.${x}`)}</span>)}</div>
        </div>
      </div>
    </div>
  );
};

// The course page itself, filling up from the first word of the plan to the
// last lesson. The editor then takes over in the same layout.
const Live: React.FC<{ session: Session; course?: Course; onRead: (lessonId: string) => void }> = ({ session, course, onRead }) => {
  const { t } = useCourseContext();
  const [seen, setSeen] = useState(false);
  const x = session.build;
  const plan = session.draft;
  const cover = course?.image && !course.image.startsWith('seed:') ? course.image : '';
  useEffect(() => { setSeen(!!cover); }, [cover]);

  const state = (l: Lesson): State => (!x ? 'wait' : x.failed.includes(l.id) ? 'failed' : x.done.includes(l.id) || !l.pending ? 'done' : x.busy.includes(l.id) ? 'write' : 'wait');
  const modules = course
    ? course.modules.map((m) => ({ title: m.title, lessons: m.lessons.map((l) => ({ id: l.id, title: l.title, lesson: l as Lesson | undefined, state: state(l) })) }))
    : (plan?.modules || []).map((m) => ({ title: m.title, lessons: m.lessons.map((title) => ({ id: '', title, lesson: undefined as Lesson | undefined, state: 'wait' as State })) }));

  const now = course ? (x?.phase === 'draw' ? 2 : 1) : session.thinking ? 0 : -1;
  const steps = [t('ui.step.plan'), t('ui.step.lessons'), t('ui.step.media')];
  const written = course && x ? flat(course).filter((l) => state(l.lesson) === 'done').length : 0;
  const title = course?.title || plan?.title || session.topic;
  const about = course ? course.description : plan?.description || (session.thinking ? t('ui.planning') : session.msgs[session.msgs.length - 1]?.bad ? '' : t('ui.planHere'));

  return (
    <div className={b(`livep ${session.auto ? 'auto' : ''}`)}>
      <div className="bm-cov">
        {cover ? <div className={b(`photo ${seen ? 'on' : ''}`)}><Art course={course!} /></div> : <div className="bm-soon"><Mark size={64} think={session.thinking || !!x} /></div>}
      </div>
      <div className="bm-head">
        <h1>{nb(title)}</h1>
        <p className="bm-desc">{nb(about)}</p>
      </div>
      <ol className="bm-steps3" aria-label={t('ui.stepsLabel')}>
        {steps.map((s, i) => (
          <li key={s} className={b(i < now ? 'ok' : i === now ? 'now' : '')} aria-current={i === now ? 'step' : undefined}>
            {i < now ? <Check size={18} strokeWidth={2.6} aria-hidden="true" /> : <i aria-hidden="true">{i + 1}</i>}{s}
          </li>
        ))}
      </ol>
      <p className="bm-hush" role="status">{now < 0 ? '' : now === 1 ? `${steps[1]} : ${written}` : steps[now]}</p>
      {modules.map((m, mi) => (
        <section key={mi} aria-label={m.title}>
          <h2 className="bm-livem">{nb(m.title)}</h2>
          <div className="bm-stack">
            {m.lessons.map((l, li) => <Row key={li} id={l.id} title={l.title} lesson={l.lesson} state={l.state} onRead={() => onRead(l.id)} />)}
          </div>
        </section>
      ))}
    </div>
  );
};

export default Live;
