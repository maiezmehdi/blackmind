import React from 'react';
import { Plus, X } from 'lucide-react';
import { useCourseContext } from '../../store/useCourseStore';
import { questionsOf } from '../../lib/course';
import { QuizQuestion } from '../../types';
import { Grow } from '../lesson/Blocks';
import { Seg } from '../shell/CourseCard';

const HIDDEN = new Set(['accessibility', 'duration', 'moduleTitle', 'kind', 'type']);
const empty = (v: any): any => (typeof v === 'string' ? '' : typeof v === 'number' ? 0 : Array.isArray(v) ? [''] : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, empty(x)])) : v);

type F = { value: any; onChange: (v: any) => void };

const Remove: React.FC<{ onClick: () => void }> = ({ onClick }) => {
  const { t } = useCourseContext();
  return <button type="button" className="bm-sq" onClick={onClick} aria-label={t('ui.remove')}><X size={20} /></button>;
};
const Add: React.FC<{ onClick: () => void; label: string }> = ({ onClick, label }) => (
  <div className="bm-add"><button type="button" onClick={onClick}><Plus size={18} />{label}</button></div>
);

// One form for every structured block: it follows the shape of the data.
const Node: React.FC<F & { name: string }> = ({ name, value, onChange }) => {
  const { t } = useCourseContext();
  const label = t(`ui.f.${name}`);
  if (typeof value === 'string') return <label className="bm-field"><span>{label}</span><Grow value={value} onChange={onChange} /></label>;
  if (typeof value === 'number') return <label className="bm-field"><span>{label}</span><input className="bm-inp" type="number" step="any" min={0} value={value} onChange={(e) => onChange(e.target.value === '' ? 0 : Number(e.target.value))} /></label>;
  if (Array.isArray(value)) {
    const set = (i: number, v: any) => onChange(value.map((x, j) => (j === i ? v : x)));
    return (
      <div className="bm-form" role="group" aria-label={label}>
        <span className="bm-lab">{label}</span>
        {value.map((x, i) => (typeof x === 'string'
          ? <div className="bm-line" key={i}><Grow label={`${label} ${i + 1}`} value={x} onChange={(v) => set(i, v)} /><Remove onClick={() => onChange(value.filter((_, j) => j !== i))} /></div>
          : <fieldset key={i}><div className="bm-line"><b>{i + 1}</b><Remove onClick={() => onChange(value.filter((_, j) => j !== i))} /></div><Fields value={x} onChange={(v) => set(i, v)} /></fieldset>))}
        <Add label={t('ui.add')} onClick={() => onChange([...value, empty(value[value.length - 1] ?? '')])} />
      </div>
    );
  }
  if (value && typeof value === 'object') return <fieldset><span className="bm-lab">{label}</span><Fields value={value} onChange={onChange} /></fieldset>;
  return null;
};

const Fields: React.FC<F> = ({ value, onChange }) => (
  <>{Object.entries(value).filter(([k, v]) => !HIDDEN.has(k) && v != null).map(([k, v]) => <Node key={k} name={k} value={v} onChange={(x) => onChange({ ...value, [k]: x })} />)}</>
);

const QuizForm: React.FC<F> = ({ value, onChange }) => {
  const { t } = useCourseContext();
  const raw: QuizQuestion[] = Array.isArray(value?.questions) ? value.questions : questionsOf(value).length ? questionsOf(value) : [value];
  const set = (i: number, q: Partial<QuizQuestion>) => onChange({ questions: raw.map((x, j) => (j === i ? { ...x, ...q } : x)) });
  return (
    <div className="bm-form">
      {raw.map((q, i) => (
        <fieldset key={i}>
          <div className="bm-line"><Grow label={t('ui.f.question')} placeholder={t('ui.f.question')} value={q.question} onChange={(v) => set(i, { question: v })} />{raw.length > 1 && <Remove onClick={() => onChange({ questions: raw.filter((_, j) => j !== i) })} />}</div>
          <span className="bm-dim">{t('ui.pickRight')}</span>
          {q.options.map((o, k) => (
            <div className="bm-line" key={k}>
              <button type="button" className="bm-sq bm-okb" aria-pressed={q.correctAnswer === k} aria-label={t('ui.markRight', { n: k + 1 })} onClick={() => set(i, { correctAnswer: k })}><i /></button>
              <Grow label={t('ui.answerN', { n: k + 1 })} placeholder={t('ui.answerN', { n: k + 1 })} value={o} onChange={(v) => set(i, { options: q.options.map((x, j) => (j === k ? v : x)) })} />
              {q.options.length > 2 && <Remove onClick={() => set(i, { options: q.options.filter((_, j) => j !== k), correctAnswer: q.correctAnswer === k ? 0 : q.correctAnswer - (q.correctAnswer > k ? 1 : 0) })} />}
            </div>
          ))}
          {q.options.length < 6 && <Add label={t('ui.addAnswer')} onClick={() => set(i, { options: [...q.options, ''] })} />}
          <label className="bm-field"><span>{t('ui.f.explanation')}</span><Grow value={q.explanation || ''} onChange={(v) => set(i, { explanation: v })} /></label>
        </fieldset>
      ))}
      <Add label={t('ui.addQuestion')} onClick={() => onChange({ questions: [...raw, { question: '', options: ['', '', ''], correctAnswer: 0, explanation: '' }] })} />
    </div>
  );
};

const BlockForm: React.FC<F & { type: string }> = ({ type, value, onChange }) => {
  const { t } = useCourseContext();
  if (type === 'quiz') return <QuizForm value={value} onChange={onChange} />;
  if (typeof value === 'string') return <Grow value={value} onChange={onChange} label={t(`ui.type.${type}`)} />;
  return (
    <div className="bm-form">
      {type === 'insight' && <Seg label={t('ui.f.kind')} value={value?.kind || 'idea'} onChange={(k) => onChange({ ...value, kind: k })} items={['idea', 'example', 'warning'].map((k) => [k, t(`ui.kind.${k}`)])} />}
      <Fields value={value || {}} onChange={onChange} />
    </div>
  );
};

export default BlockForm;
