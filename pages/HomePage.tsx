import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Paperclip, X } from 'lucide-react';
import { useCourseContext } from '../store/useCourseStore';
import { b, isCalm, nb } from '../lib/b';
import { doneIds, flat, resumeIndex } from '../lib/course';
import { keepText, startDraft, takeKept } from '../lib/draft';
import { ACCEPT, readSourceFile } from '../lib/importFile';
import { readText, writeText } from '../lib/storage';
import Art from '../components/brand/Art';
import Composer from '../components/brand/Composer';
import { Bricks, Words } from '../components/brand/Words';
import { CourseCard, More, NewCourseCard } from '../components/shell/CourseCard';
import { Sheet } from '../components/shell/Overlays';
import { useShell } from '../components/shell/ShellContext';

const HomePage: React.FC = () => {
  const { courses, marketplaceCourses, openCourse, t } = useCourseContext();
  const { go, toast } = useShell();
  const [text, setText] = useState(takeKept);
  const [auto, setAuto] = useState(false);
  const [source, setSource] = useState<{ name: string; text: string } | null>(null);
  const [strip, setStrip] = useState(1);
  const [privacy, setPrivacy] = useState(() => !readText('blackmind_privacy_ack'));
  const file = useRef<HTMLInputElement>(null);

  useEffect(() => { keepText(text); }, [text]);

  const submit = () => { keepText(''); go(startDraft({ text: text.trim(), auto, source: source || undefined })); };
  const attach = async (f?: File) => {
    if (!f) return;
    try {
      const s = await readSourceFile(f);
      setSource(s);
      if (!text.trim()) setText(t('ui.fromDocument', { name: s.name }));
      if (s.cut) toast(t('ui.documentCut'));
    } catch (e: any) {
      toast(t(e?.message === 'unsupported' ? 'ui.documentType' : 'ui.documentUnreadable'));
    }
  };

  const started = courses.filter((c) => flat(c).length && !c.modules.every((m) => m.lessons.every((l) => l.pending)));
  const resume = started.find((c) => c.progress > 0 && c.progress < 100) || started.find((c) => c.progress < 100) || started[0];
  const owned = new Set(courses.flatMap((c) => [c.id, c.originalCourseId, c.title]));
  const discover = marketplaceCourses.filter((c) => !owned.has(c.id) && !owned.has(c.title)).slice(0, 5);
  const ideas = [1, 2, 3, 4, 5].map((n) => t(`ui.idea${n}`));

  const parallax = (e: React.PointerEvent<HTMLElement>) => {
    if (e.pointerType !== 'mouse' || isCalm()) return;
    const r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--mx', `${((e.clientX - r.left) / r.width - 0.5) * -46}px`);
    e.currentTarget.style.setProperty('--my', `${((e.clientY - r.top) / r.height - 0.5) * -34}px`);
  };
  const next = resume ? resumeIndex(resume) : 0;
  const finished = !!resume && resume.progress >= 100;

  return (
    <>
      <section className={b('hero wrap')}>
        <h1><Words text={t('ui.homeTitle')} /></h1>
        <Composer
          place="home" value={text} onChange={setText} onSubmit={submit} auto={auto}
          label={t('ui.subjectLabel')} placeholder={t('ui.homePlaceholder')} sendLabel={t('ui.createCourse')}
        >
          <input ref={file} type="file" accept={ACCEPT} hidden onChange={(e) => { attach(e.target.files?.[0]); e.target.value = ''; }} />
          <button type="button" className="bm-pill" aria-label={source ? t('ui.removeFile', { name: source.name }) : t('ui.attach')} onClick={() => (source ? setSource(null) : file.current?.click())}>
            {source ? <X size={20} /> : <Paperclip size={20} strokeWidth={1.8} />}<span className="bm-file">{source ? source.name : t('ui.attach')}</span>
          </button>
          <button type="button" className="bm-pill" aria-pressed={auto} onClick={() => setAuto(!auto)}><span className="bm-sw" />{t('ui.autoMode')}</button>
        </Composer>
        <div className="bm-ideas">
          {ideas.map((x) => <button key={x} onClick={() => { setText(x); document.querySelector<HTMLTextAreaElement>('[data-composer=home]')?.focus({ preventScroll: true }); }}>{nb(x)}</button>)}
        </div>
      </section>

      {resume && (
        <section className={b('sec wrap')}>
          <button className="bm-resume" onPointerMove={parallax} onClick={(e) => go(`/learn/${resume.id}`, e.currentTarget.querySelector('.bm-art') as HTMLElement | null)}>
            <span className="bm-art"><Art course={resume} /></span>
            <div>
              <b>{nb(resume.title)}</b>
              <Bricks total={flat(resume).length} done={(i) => doneIds(resume).has(flat(resume)[i].lesson.id)} />
              <span className="bm-btn">{finished ? t('ui.readAgain') : resume.progress ? t('ui.resumeLesson', { n: next + 1 }) : t('ui.startCourse')}<ArrowRight size={20} /></span>
            </div>
          </button>
        </section>
      )}

      <section className="bm-sec">
        <header className="bm-wrap"><h2>{t('ui.yourCourses')}</h2>{courses.length > 0 && <More to="/courses" label={t('ui.seeAll')} />}</header>
        <div className="bm-shelf">
          {courses.slice(0, 8).map((c) => <CourseCard key={c.id} course={c} owned />)}
          <div className="bm-cardw"><NewCourseCard /></div>
        </div>
      </section>

      {discover.length > 0 && (
        <section className={b('sec wrap')}>
          <header><h2>{t('ui.discover')}</h2><More to="/marketplace" label={t('ui.nav.explore')} /></header>
          <div className="bm-strips">
            {discover.map((c, i) => (
              <button
                key={c.id} className={i === Math.min(strip, discover.length - 1) ? 'bm-on' : ''}
                onPointerMove={(e) => e.pointerType === 'mouse' && i !== strip && setStrip(i)} onFocus={() => setStrip(i)}
                onClick={() => go(`/learn/${openCourse(c)}`)}
              >
                <span className="bm-sr">{c.title}</span>
                <div className="bm-art"><Art course={c} /></div>
                <span aria-hidden="true"><b>{nb(c.title)}</b>{nb(c.description)}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      <Sheet open={privacy} onClose={() => { writeText('blackmind_privacy_ack', '1'); setPrivacy(false); }} title={t('home.privacyTitle')}>
        <p className="bm-dim">{t('home.privacyIntro')}</p>
        <ul className="bm-keys">{[1, 2, 3].map((n) => <li key={n}>{nb(t(`home.privacyPoint${n}`))}</li>)}</ul>
        <div><button className="bm-btn" onClick={() => { writeText('blackmind_privacy_ack', '1'); setPrivacy(false); }}>{t('home.privacyAck')}</button></div>
      </Sheet>
    </>
  );
};

export default HomePage;
