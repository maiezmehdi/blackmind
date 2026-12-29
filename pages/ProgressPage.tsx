import React, { useMemo, useState } from 'react';
import { Download, Plus, X } from 'lucide-react';
import { dayKey, MINUTES_PER_LESSON, useCourseContext } from '../store/useCourseStore';
import { b, nb } from '../lib/b';
import { Bricks, Words } from '../components/brand/Words';
import { CourseCard } from '../components/shell/CourseCard';

const DAYS = 84;

const ProgressPage: React.FC = () => {
  const { courses, studyLog, weeklyGoals, addWeeklyGoal, removeWeeklyGoal, language, t } = useCourseContext();
  const [adding, setAdding] = useState(false);
  const [target, setTarget] = useState('3');

  const days = useMemo(() => Array.from({ length: DAYS }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (DAYS - 1 - i));
    return { d, n: studyLog[dayKey(d)] || 0 };
  }), [studyLog]);
  const sum = (l: { n: number }[]) => l.reduce((a, x) => a + x.n, 0);
  const total = sum(days);
  const week = sum(days.slice(-7));
  // Today only breaks the streak once it is over.
  let run = 0;
  for (let i = DAYS - 1; i >= 0; i--) { if (days[i].n) run++; else if (i < DAYS - 1) break; }
  const monday = (new Date().getDay() + 6) % 7;
  const thisWeek = sum(days.slice(-1 - monday));
  const finished = courses.filter((c) => c.progress >= 100);
  const date = new Intl.DateTimeFormat(language === 'fr' ? 'fr-FR' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long' });

  const save = () => {
    const rows = [['date', 'lessons_completed', 'estimated_minutes'], ...Object.keys(studyLog).sort().map((k) => [k, String(studyLog[k]), String(studyLog[k] * MINUTES_PER_LESSON)])];
    const url = URL.createObjectURL(new Blob([rows.map((r) => r.join(',')).join('\n')], { type: 'text/csv' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: 'blackmind-progress.csv' });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className={b('pg wrap')}>
      <div className="bm-title">
        <h1><Words text={t('ui.wall')} /></h1>
        {total > 0 && <button className={b('btn soft')} onClick={save}><Download size={20} />{t('ui.exportCsv')}</button>}
      </div>
      <p className="bm-lede">{nb(t(total ? 'ui.wallText' : 'ui.wallEmpty'))}</p>
      <div className="bm-wall" role="img" aria-label={t('ui.wallLabel', { n: total })}>
        {days.map((x, i) => <i key={i} title={`${date.format(x.d)} : ${t('ui.lessonCount', { n: x.n })}`} className={`${i === DAYS - 1 ? 'bm-today' : ['', 'bm-a', 'bm-b', 'bm-c'][Math.min(3, x.n)]}`} style={{ ['--n' as any]: i }} />)}
      </div>
      <div className="bm-figs">
        <p><span className="bm-big">{week}</span>{t('ui.figWeek', { n: week })}</p>
        <p><span className="bm-big">{run}</span>{t('ui.figRun', { n: run })}</p>
        <p><span className="bm-big">{total}</span>{t('ui.figTotal', { n: total })}</p>
      </div>

      <section className="bm-sec">
        <header><h2>{t('ui.weekGoal')}</h2></header>
        <div className="bm-list">
          {weeklyGoals.map((g) => {
            const done = g.unit === 'minutes' ? thisWeek * MINUTES_PER_LESSON : thisWeek;
            const bricks = Math.min(12, Math.max(1, g.unit === 'minutes' ? Math.ceil(g.target / MINUTES_PER_LESSON) : g.target));
            return (
              <div className="bm-set" key={g.id}>
                <div><b>{g.title}</b><small>{t('ui.goalState', { n: Math.min(done, g.target), total: g.target, unit: t(g.unit === 'minutes' ? 'ui.unitMinutes' : 'ui.unitLessons') })}</small><Bricks total={bricks} done={(i) => i < Math.floor((done / g.target) * bricks)} /></div>
                <button className="bm-sq" onClick={() => removeWeeklyGoal(g.id)} aria-label={t('ui.removeGoal', { title: g.title })}><X size={20} /></button>
              </div>
            );
          })}
          {adding
            ? (
              <form className="bm-set" onSubmit={(e) => { e.preventDefault(); const n = Math.round(Number(target)); if (n > 0) { addWeeklyGoal(t('ui.goalName', { n }), n, 'lessons'); setAdding(false); } }}>
                <label className="bm-field" style={{ flex: 1 }}><span>{t('ui.goalHow')}</span><input className="bm-inp" type="number" min={1} max={50} autoFocus required value={target} onChange={(e) => setTarget(e.target.value)} /></label>
                <button className="bm-btn">{t('ui.ok')}</button>
              </form>
            )
            : <div><button className={b('btn soft')} onClick={() => setAdding(true)}><Plus size={20} />{t('ui.setGoal')}</button></div>}
        </div>
      </section>

      {finished.length > 0 && (
        <section className="bm-sec">
          <header><h2>{t('ui.finishedCourses')}</h2></header>
          <div className="bm-grid">{finished.map((c) => <CourseCard key={c.id} course={c} owned />)}</div>
        </section>
      )}
    </div>
  );
};

export default ProgressPage;
