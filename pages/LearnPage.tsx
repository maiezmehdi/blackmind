import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Navigate, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, Copy, Pencil, Square, Volume2 } from 'lucide-react';
import { useCourseContext } from '../store/useCourseStore';
import { Course } from '../types';
import { b, isCalm, nb } from '../lib/b';
import { doneIds, flat, questionsOf, resumeIndex } from '../lib/course';
import { speakLesson } from '../lib/speech';
import Art from '../components/brand/Art';
import Party from '../components/brand/Party';
import { Bricks, Words } from '../components/brand/Words';
import { LessonView } from '../components/lesson/Blocks';
import { useSession } from '../components/create/session';
import { DockSlot, useShell } from '../components/shell/ShellContext';

const Reader: React.FC<{ course: Course }> = ({ course }) => {
  const { completeLesson, patchCourse, remixCourse, accessibility, language, t } = useCourseContext();
  const { go, toast } = useShell();
  const lessons = flat(course);
  const writing = !!useSession(course.id)?.build; // being written while it is read
  const [at, setAt] = useState(() => resumeIndex(course));
  const [passed, setPassed] = useState<Set<string>>(new Set());
  const [fill, setFill] = useState(0.02);
  const [party, setParty] = useState(false);
  const [talking, setTalking] = useState(false);
  const hush = useRef<(() => void) | null>(null);
  const read = useRef<HTMLDivElement>(null);
  const article = useRef<HTMLElement>(null);
  const syllabus = useRef<HTMLElement>(null);

  const i = Math.min(at, lessons.length - 1);
  const { lesson } = lessons[i];
  const done = doneIds(course);
  const isDone = done.has(lesson.id);
  const quizzes = lesson.content.filter((x) => x.type === 'quiz' && questionsOf(x.value).length);
  const last = i >= lessons.length - 1;

  useEffect(() => { patchCourse(course.id, (c) => (c.lastLessonId === lesson.id ? c : { ...c, lastLessonId: lesson.id })); }, [course.id, lesson.id, patchCourse]);

  // The brick of the current lesson fills up as you scroll through it.
  useEffect(() => {
    const track = () => {
      const r = article.current?.getBoundingClientRect();
      if (r) setFill(Math.round(Math.max(0.04, Math.min(1, (window.innerHeight * 0.8 - r.top) / r.height)) * 50) / 50);
    };
    track();
    window.addEventListener('scroll', track, { passive: true });
    return () => window.removeEventListener('scroll', track);
  }, [i]);

  const silence = () => { hush.current?.(); hush.current = null; setTalking(false); };
  useEffect(() => silence, [i]);
  useLayoutEffect(() => {
    const on = syllabus.current?.querySelector<HTMLElement>('[aria-current]');
    if (on) syllabus.current?.scrollTo({ left: on.offsetLeft - 20 });
  }, [i]);

  const show = (n: number) => {
    if (n < 0 || n >= lessons.length) return;
    setAt(n);
    requestAnimationFrame(() => {
      const y = (read.current?.getBoundingClientRect().top || 0) + window.scrollY - 60;
      window.scrollTo({ top: y, behavior: isCalm() || window.scrollY > y ? 'instant' as ScrollBehavior : 'smooth' });
    });
  };

  const quizDone = (blockId: string) => {
    const ok = new Set(passed).add(blockId);
    setPassed(ok);
    if (quizzes.every((x) => ok.has(x.id))) completeLesson(course.id, lesson.id);
  };

  const next = () => {
    if (lesson.pending) { if (last) go('/courses'); else show(i + 1); return; }
    const missing = !isDone && quizzes.find((x) => !passed.has(x.id));
    if (missing) {
      const all = article.current?.querySelectorAll('[data-quiz]');
      all?.[quizzes.indexOf(missing)]?.scrollIntoView({ block: 'center', behavior: isCalm() ? 'instant' as ScrollBehavior : 'smooth' });
      toast(t('ui.quizFirst'));
      return;
    }
    completeLesson(course.id, lesson.id);
    if (last && writing) { go(`/create?editId=${course.id}`); return; }
    if (!last) { show(i + 1); return; }
    const left = lessons.findIndex((x) => x.lesson.id !== lesson.id && !done.has(x.lesson.id) && !x.lesson.pending);
    if (left >= 0) { show(left); toast(t('ui.lessonsLeft')); } else setParty(true);
  };

  const listen = () => {
    if (talking) { silence(); return; }
    setTalking(true);
    hush.current = speakLesson(lesson, course.language || language, () => setTalking(false));
  };
  const remix = () => { const c = remixCourse(course.id); if (c) go(`/create?editId=${c.id}`); };

  return (
    <>
      <header className="bm-lead">
        <div className="bm-wrap">
          <div>
            <h1><Words text={course.title} /></h1>
            {course.description && <p>{nb(course.description)}</p>}
          </div>
          <div className="bm-art" data-cover><Art course={course} /></div>
        </div>
      </header>
      <div className={b('read wrap')} ref={read}>
        <nav className="bm-syl" aria-label={t('ui.lessons')} ref={syllabus}>
          {course.modules.map((m) => (
            <React.Fragment key={m.id}>
              {course.modules.length > 1 && <h3>{nb(m.title)}</h3>}
              {m.lessons.map((l) => {
                const n = lessons.findIndex((x) => x.lesson === l);
                return (
                  <button key={l.id} onClick={() => show(n)} className={n === i ? 'bm-on' : ''} aria-current={n === i ? 'true' : undefined}>
                    <span>{nb(l.title)}</span>{done.has(l.id) && <Check size={20} aria-label={t('ui.done')} />}
                  </button>
                );
              })}
            </React.Fragment>
          ))}
        </nav>
        <article className="bm-art-c" ref={article} key={lesson.id}>
          <div className="bm-lhead">
            <h2>{nb(lesson.title)}</h2>
            <div className="bm-lbar">
              {'speechSynthesis' in window && !lesson.pending && <button className={b(accessibility.audioReading ? 'btn' : 'btn soft')} onClick={listen}>{talking ? <Square size={18} fill="currentColor" /> : <Volume2 size={20} />}{talking ? t('ui.stopListening') : t('ui.listen')}</button>}
              <button className={b('btn soft')} onClick={() => go(`/create?editId=${course.id}`)}><Pencil size={18} />{t('ui.edit')}</button>
              {course.allowRemix && <button className={b('btn soft')} onClick={remix}><Copy size={18} />{t('learn.remix')}</button>}
            </div>
          </div>
          {lesson.pending && writing
            ? <div className="bm-empty" role="status"><p className="bm-h3">{t('ui.beingWritten')}</p>{lesson.goal && <p className="bm-dim">{nb(lesson.goal)}</p>}</div>
            : lesson.pending
            ? <div className="bm-empty"><p className="bm-h3">{t('ui.notWritten')}</p>{lesson.goal && <p className="bm-dim">{nb(lesson.goal)}</p>}<button className="bm-btn" onClick={() => go(`/create?editId=${course.id}`)}>{t('ui.openEditor')}</button></div>
            : <LessonView lesson={lesson} course={course} onQuizDone={quizDone} />}
        </article>
      </div>
      <DockSlot>
        <div className="bm-d-play">
          <button className="bm-sq" disabled={i === 0} onClick={() => show(i - 1)} aria-label={t('ui.prevLesson')}><ArrowLeft size={22} /></button>
          <div className="bm-mid"><span>{nb(lesson.title)}</span><Bricks total={lessons.length} done={(n) => done.has(lessons[n].lesson.id)} current={i} fill={fill} /></div>
          <button className="bm-btn" onClick={next}>{last ? t('ui.finish') : t('ui.next')}{last ? <Check size={20} /> : <ArrowRight size={20} />}</button>
        </div>
      </DockSlot>
      {party && (
        <Party
          title={t('ui.courseDone')} text={course.title} onClose={() => setParty(false)}
          actions={[{ label: t('ui.seeWall'), run: () => { setParty(false); go('/progress'); } }, { label: t('ui.backHome'), run: () => { setParty(false); go('/'); } }]}
        />
      )}
    </>
  );
};

const LearnPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { courses } = useCourseContext();
  const course = courses.find((c) => c.id === id);
  if (!course) return <Navigate to="/courses" replace />;
  if (!flat(course).length) return <Navigate to={`/create?editId=${course.id}`} replace />;
  return <Reader key={course.id} course={course} />;
};

export default LearnPage;
