import React, { useId, useState } from 'react';
import { ArrowRight, Check, ExternalLink, Search, TriangleAlert, X } from 'lucide-react';
import { ContentBlock, Course, Lesson } from '../../types';
import { useCourseContext } from '../../store/useCourseStore';
import { b, nb } from '../../lib/b';
import { flat, hash, minutesFor, questionsOf } from '../../lib/course';
import { readText, writeText } from '../../lib/storage';
import ArModelBlock from '../ArModelBlock';
import { BlockArt } from '../brand/Art';
import { BrickText } from '../brand/Words';
import Markdown from './Markdown';
import Widget from './Widgets';
import { FIGURES } from '../../data/figures';

type P = { block: ContentBlock; course: Course; onQuizDone?: () => void };
const s = (v: any): string => (typeof v === 'string' ? v : v == null ? '' : String(v));
const arr = (v: any): any[] => (Array.isArray(v) ? v : []);

const Picture: React.FC<P> = ({ block }) => {
  const [bad, setBad] = useState(false);
  const caption = block.caption || '';
  return (
    <figure className="bm-bloc bm-fig">
      {typeof block.value === 'string' && block.value.startsWith('fig:')
        ? <div className="bm-draw" role="img" aria-label={caption} dangerouslySetInnerHTML={{ __html: FIGURES[block.value.slice(4)] || '' }} />
        : block.value && !bad
        ? <img src={block.value} alt={caption} loading="lazy" onError={() => setBad(true)} />
        : <div className="bm-ph"><BlockArt seed={hash(block.id + (block.prompt || ''))} still /></div>}
      {caption && <figcaption>{nb(caption)}</figcaption>}
    </figure>
  );
};

const safeUrl = (u: string) => /^(https:|data:(video|audio)\/|blob:)/.test(u);
const Video: React.FC<P> = ({ block }) => {
  const { t } = useCourseContext();
  const v = block.value;
  if (typeof v === 'string' && safeUrl(v)) {
    const embed = /youtube|youtu\.be|vimeo/.test(v);
    return (
      <figure className="bm-bloc bm-fig">
        <div className="bm-frame">
          {embed
            ? <iframe src={v} title={block.caption || t('ui.video')} loading="lazy" allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowFullScreen />
            : <video src={v} controls preload="metadata" />}
        </div>
        {block.caption && <figcaption>{nb(block.caption)}</figcaption>}
      </figure>
    );
  }
  const query = s(v?.query);
  if (!query) return null;
  return (
    <div className="bm-bloc bm-pad">
      <h3>{nb(query)}</h3>
      <p className="bm-dim">{t('ui.videoSearch')}</p>
      <div><a className={b('btn soft')} href={`https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`} target="_blank" rel="noopener noreferrer"><Search size={20} />{t('ui.searchYoutube')}<ExternalLink size={18} /></a></div>
    </div>
  );
};

const Quiz: React.FC<P> = ({ block, onQuizDone }) => {
  const { t } = useCourseContext();
  const id = useId();
  const questions = questionsOf(block.value);
  const [at, setAt] = useState(0);
  const [pick, setPick] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);
  const [missed, setMissed] = useState<number[]>([]);
  const [over, setOver] = useState(false);
  if (!questions.length) return null;
  const q = questions[Math.min(at, questions.length - 1)];
  const good = checked && pick === q.correctAnswer;
  const last = at >= questions.length - 1;
  const first = questions.length - missed.length;

  const check = () => {
    setChecked(true);
    if (pick !== q.correctAnswer) { if (!missed.includes(at)) setMissed([...missed, at]); }
    else if (last) { setOver(true); onQuizDone?.(); }
  };
  const restart = () => { setAt(0); setPick(null); setChecked(false); setMissed([]); setOver(false); };
  const move = (e: React.KeyboardEvent) => {
    const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
    if (!d || good) return;
    e.preventDefault();
    const next = ((pick ?? (d > 0 ? -1 : 0)) + d + q.options.length) % q.options.length;
    setPick(next); setChecked(false);
    (e.currentTarget.children[next] as HTMLElement)?.focus();
  };

  return (
    <section className="bm-bloc bm-quiz" data-quiz>
      {questions.length > 1 && <span className="bm-count">{t('ui.questionOf', { n: at + 1, total: questions.length })}</span>}
      <h3 id={id}>{nb(q.question)}</h3>
      <div role="radiogroup" aria-labelledby={id} onKeyDown={move} style={{ display: 'grid', gap: 8 }}>
        {q.options.map((o, i) => (
          <button
            key={`${at}-${i}`} role="radio" aria-checked={pick === i} disabled={good} tabIndex={pick === i || (pick === null && i === 0) ? 0 : -1}
            className={b(`opt ${checked && pick === i ? (good ? 'ok' : 'no') : ''}`)}
            onClick={() => { setPick(i); setChecked(false); }}
          ><i>{checked && pick === i && (good ? <Check size={18} strokeWidth={3} /> : <X size={18} strokeWidth={3} />)}</i><span>{nb(o)}</span></button>
        ))}
      </div>
      <div role="status">
        {checked && (
          <p className="bm-why"><b>{good ? t('ui.right') : t('ui.wrong')}</b> {good ? nb(q.explanation || '') : t('ui.tryAgain')}{over && questions.length > 1 && <><br />{t('ui.score', { n: first, total: questions.length })}</>}</p>
        )}
      </div>
      {!good && <button className="bm-btn" disabled={pick === null || checked} onClick={check}>{t('ui.check')}</button>}
      {good && !last && <button className="bm-btn" onClick={() => { setAt(at + 1); setPick(null); setChecked(false); }}>{t('ui.nextQuestion')}<ArrowRight size={20} /></button>}
      {over && missed.length > 0 && <button className={b('btn soft')} onClick={restart}>{t('ui.redoQuiz')}</button>}
    </section>
  );
};

const Exercise: React.FC<P> = ({ block }) => {
  const { t } = useCourseContext();
  const v = typeof block.value === 'string' ? { instructions: block.value } : block.value || {};
  const key = `blackmind_note_${block.id}`;
  const [note, setNote] = useState(() => readText(key) || '');
  const [open, setOpen] = useState(false);
  return (
    <section className="bm-ex">
      <h3>{nb(s((v as any).title)) || t('ui.exercise')}</h3>
      <Markdown text={s(v.instructions)} small />
      <label className="bm-field"><span>{t('ui.yourAnswer')}</span>
        <Grow value={note} onChange={(x) => { setNote(x); writeText(key, x || null); }} placeholder={t('ui.answerPlaceholder')} />
      </label>
      {s((v as any).solution) && (open
        ? <div className="bm-sol"><Markdown text={(v as any).solution} small /></div>
        : <div><button className={b('btn soft')} onClick={() => setOpen(true)}>{t('ui.seeSolution')}</button></div>)}
    </section>
  );
};

// Textarea that grows with its content, never scrolls.
export const Grow: React.FC<{ value: string; onChange: (v: string) => void; placeholder?: string; label?: string; className?: string; onEnter?: () => void; autoFocus?: boolean }> = ({ value, onChange, placeholder, label, className, onEnter, autoFocus }) => {
  const ref = React.useRef<HTMLTextAreaElement>(null);
  React.useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => { el.style.height = 'auto'; el.style.height = `${el.scrollHeight}px`; };
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, [value]);
  return (
    <textarea
      ref={ref} rows={1} value={value} placeholder={placeholder} aria-label={label} autoFocus={autoFocus} className={`bm-inp ${className || ''}`}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={(e) => { if (onEnter && e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); onEnter(); } }}
    />
  );
};

const Steps: React.FC<P> = ({ block }) => {
  const [open, setOpen] = useState(0);
  const v = block.value || {};
  return (
    <section className="bm-bloc bm-pad">
      {s(v.title) && <h3>{nb(v.title)}</h3>}
      <ol className="bm-steps">
        {arr(v.steps).map((x, i) => (
          <li key={i}>
            <button aria-expanded={open === i} onClick={() => setOpen(open === i ? -1 : i)}><i aria-hidden="true">{i + 1}</i>{nb(s(x.title))}</button>
            {open === i && s(x.text) && <div><Markdown text={x.text} small /></div>}
          </li>
        ))}
      </ol>
    </section>
  );
};

const Cards: React.FC<P> = ({ block }) => {
  const [seen, setSeen] = useState<Record<number, boolean>>({});
  const { t } = useCourseContext();
  const v = block.value || {};
  return (
    <section className="bm-bloc bm-pad">
      <h3>{nb(s(v.title)) || t('ui.cards')}</h3>
      <div className="bm-flip">
        {arr(v.cards).map((x, i) => (
          <button key={i} aria-pressed={!!seen[i]} onClick={() => setSeen({ ...seen, [i]: !seen[i] })}>
            <span><span aria-hidden={!!seen[i]}>{nb(s(x.front))}</span><span aria-hidden={!seen[i]}>{nb(s(x.back))}</span></span>
          </button>
        ))}
      </div>
    </section>
  );
};

const Chart: React.FC<P> = ({ block }) => {
  const { language } = useCourseContext();
  const v = block.value || {};
  const items = arr(v.items).filter((x) => Number.isFinite(Number(x?.value)));
  const unit = s(v.unit);
  const max = Math.max(...items.map((x) => Number(x.value)), unit.trim() === '%' ? 100 : 0) || 1;
  return (
    <section className="bm-bloc bm-bars">
      {s(v.title) && <h3>{nb(v.title)}</h3>}
      {items.map((x, i) => (
        <div key={i}>
          <p><b>{Number(x.value).toLocaleString(language)}{unit && <>{'\u00a0'}{unit}</>}</b>{nb(s(x.label))}</p>
          <i style={{ ['--len' as any]: `${Math.max(1, (Number(x.value) / max) * 100)}%`, ['--c' as any]: `color-mix(in srgb, var(--w) ${[100, 72, 52, 86, 62, 42][i % 6]}%, var(--panel))` }} />
        </div>
      ))}
      {s(v.note) && <p className="bm-dim bm-note-s">{nb(v.note)}</p>}
    </section>
  );
};

const Overview: React.FC<P> = ({ block, course }) => {
  const { t } = useCourseContext();
  const v = block.value || {};
  const goals = arr(v.objectives).map(s).filter(Boolean);
  const needs = arr(v.prerequisites).map(s).filter(Boolean);
  const minutes = flat(course).reduce((n, x) => n + minutesFor(x.lesson), 0);
  return (
    <section className="bm-meta">
      <div className="bm-facts">
        <span>{t('ui.lessonCount', { n: flat(course).length })}</span>
        <span>{t('ui.minutes', { n: minutes })}</span>
        {s(v.level) && <span>{nb(v.level)}</span>}
      </div>
      {goals.length > 0 && <div className="bm-bloc bm-pad"><h3>{t('ui.goals')}</h3><ul className="bm-keys">{goals.map((x) => <li key={x}>{nb(x)}</li>)}</ul></div>}
      {needs.length > 0 && <p className="bm-dim"><b>{t('ui.needs')}</b> {nb(needs.join(', '))}</p>}
    </section>
  );
};

export const BlockView: React.FC<P & { fresh?: boolean }> = (p) => {
  const { block, fresh } = p;
  const { t } = useCourseContext();
  const v = block.value;
  switch (block.type) {
    case 'text': return fresh && !/[*#`|$]|^- /m.test(s(v)) ? <div className="bm-md"><p><BrickText text={s(v)} /></p></div> : <Markdown text={v} />;
    case 'image': return <Picture {...p} />;
    case 'video': return <Video {...p} />;
    case 'quiz': return <Quiz {...p} />;
    case 'exercise': return <Exercise {...p} />;
    case 'steps': return <Steps {...p} />;
    case 'cards': return <Cards {...p} />;
    case 'chart': return <Chart {...p} />;
    case 'overview': return <Overview {...p} />;
    case 'widget': return <Widget name={s(v)} />;
    case 'ar': return v ? <ArModelBlock value={v} onUpload={() => {}} isEditable={false} /> : null;
    case 'insight': {
      const kind = ['example', 'warning'].includes(v?.kind) ? v.kind : 'idea';
      return (
        <section className={b(`tip ${kind}`)}>
          <h3>{kind === 'warning' && <TriangleAlert size={24} aria-label={t('ui.kind.warning')} />}{nb(s(v?.title)) || t(`ui.kind.${kind}`)}</h3>
          <Markdown text={typeof v === 'string' ? v : v?.content} />
        </section>
      );
    }
    case 'keypoints': return (
      <section className="bm-bloc bm-pad"><h3>{nb(s(v?.title)) || t('ui.keypoints')}</h3><ul className="bm-keys">{arr(v?.points).map((x, i) => <li key={i}>{nb(s(x))}</li>)}</ul></section>
    );
    case 'compare': return (
      <section className="bm-bloc bm-pad">
        {s(v?.title) && <h3>{nb(v.title)}</h3>}
        <div className="bm-cmp">{[v?.left, v?.right].map((x, i) => <div key={i}><b>{nb(s(x?.title))}</b><ul>{arr(x?.points).map((y, j) => <li key={j}>{nb(s(y))}</li>)}</ul></div>)}</div>
      </section>
    );
    case 'timeline': return (
      <section className="bm-bloc bm-pad">
        {s(v?.title) && <h3>{nb(v.title)}</h3>}
        <ol className="bm-tl">{arr(v?.items).map((x, i) => <li key={i}><div><span>{nb(s(x.date))}</span><b>{nb(s(x.title))}</b>{s(x.text) && <p>{nb(x.text)}</p>}</div></li>)}</ol>
      </section>
    );
    case 'audio': return typeof v === 'string' && safeUrl(v) ? <audio controls src={v} style={{ width: '100%' }} /> : typeof v === 'string' ? <Markdown text={v} /> : null;
    case 'action': return <Markdown text={typeof v === 'string' ? v : v?.text || v?.content} />;
    default: return null;
  }
};

export const LessonView: React.FC<{ lesson: Lesson; course: Course; onQuizDone?: (blockId: string) => void }> = ({ lesson, course, onQuizDone }) => (
  <>{lesson.content.map((x) => <BlockView key={x.id} block={x} course={course} onQuizDone={() => onQuizDone?.(x.id)} />)}</>
);
