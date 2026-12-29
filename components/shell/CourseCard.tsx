import React, { useState } from 'react';
import { ArrowRight, Copy, MoreHorizontal, Pencil, Trash2 } from 'lucide-react';
import { Course } from '../../types';
import { useCourseContext } from '../../store/useCourseStore';
import { nb } from '../../lib/b';
import { doneIds, flat } from '../../lib/course';
import Art from '../brand/Art';
import Mark from '../brand/Mark';
import { Menu } from './Overlays';
import { useShell } from './ShellContext';

export const useRemoveCourse = () => {
  const { courses, deleteCourse, addCourse, t } = useCourseContext();
  const { toast } = useShell();
  return (course: Course) => {
    const at = courses.findIndex((c) => c.id === course.id);
    deleteCourse(course.id);
    toast(t('ui.courseDeleted'), () => addCourse(course, Math.max(0, at)));
  };
};

export const CourseCard: React.FC<{ course: Course; owned?: boolean }> = ({ course, owned }) => {
  const { openCourse, remixCourse, t } = useCourseContext();
  const { go } = useShell();
  const remove = useRemoveCourse();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const total = flat(course).length;
  const done = owned ? doneIds(course).size : 0;
  const open = (e: React.MouseEvent<HTMLElement>) => {
    const art = e.currentTarget.querySelector<HTMLElement>('.bm-art');
    go(`/learn/${openCourse(course)}`, art);
  };
  const remix = () => { const c = remixCourse(course.id); if (c) go(`/create?editId=${c.id}`); };
  return (
    <div className="bm-cardw">
      <button className="bm-card" onClick={open}>
        <span className="bm-art"><Art course={course} />{course.price && !owned && <span className="bm-tagp">{course.price}</span>}</span>
        <span><b>{nb(course.title)}</b><span>{done ? t('ui.doneOf', { n: done, total }) : t('ui.lessonCount', { n: total })}</span></span>
      </button>
      {owned && (
        <>
          <button className="bm-sq bm-dots" onClick={(e) => setAnchor(e.currentTarget)} aria-label={t('ui.optionsFor', { title: course.title })} aria-haspopup="true"><MoreHorizontal size={22} /></button>
          <Menu
            anchor={anchor} onClose={() => setAnchor(null)} label={t('ui.optionsFor', { title: course.title })}
            items={[
              { label: t('ui.edit'), icon: Pencil, run: () => go(`/create?editId=${course.id}`) },
              { label: t('ui.duplicate'), icon: Copy, run: remix, hidden: !course.allowRemix },
              { label: t('common.delete'), icon: Trash2, run: () => remove(course), bad: true },
            ]}
          />
        </>
      )}
    </div>
  );
};

export const NewCourseCard: React.FC = () => {
  const { t } = useCourseContext();
  const { newCourse } = useShell();
  return (
    <button className="bm-card bm-new" onClick={newCourse}>
      <span className="bm-art"><Mark size={120} /></span>
      <span><b>{t('ui.newCourse')}</b><span>{t('ui.oneSentence')}</span></span>
    </button>
  );
};

export const More: React.FC<{ to: string; label: string }> = ({ to, label }) => {
  const { go } = useShell();
  return <button className="bm-more" onClick={() => go(to)}>{label}<ArrowRight size={20} strokeWidth={1.8} /></button>;
};

export const Seg: React.FC<{ items: [string, string][]; value: string; onChange: (v: string) => void; label: string }> = ({ items, value, onChange, label }) => (
  <div className="bm-seg" role="group" aria-label={label}>
    {items.map(([k, text]) => <button key={k} aria-pressed={k === value} onClick={() => onChange(k)}>{text}</button>)}
  </div>
);
