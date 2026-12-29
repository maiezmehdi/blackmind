import React, { useState } from 'react';
import { useCourseContext } from '../store/useCourseStore';
import { b } from '../lib/b';
import { Words } from '../components/brand/Words';
import { CourseCard, NewCourseCard, Seg } from '../components/shell/CourseCard';

const CoursesPage: React.FC = () => {
  const { courses, t } = useCourseContext();
  const [filter, setFilter] = useState('all');
  const list = courses.filter((c) => (filter === 'all' ? true : filter === 'done' ? c.progress >= 100 : c.progress > 0 && c.progress < 100));
  return (
    <div className={b('pg wrap')}>
      <div className="bm-title">
        <h1><Words text={t('ui.myCourses')} /></h1>
        <Seg label={t('ui.filter')} value={filter} onChange={setFilter} items={[['all', t('ui.all')], ['doing', t('ui.doing')], ['done', t('ui.finished')]]} />
      </div>
      <div className="bm-grid">
        {list.map((c) => <CourseCard key={c.id} course={c} owned />)}
        {filter === 'all' && <NewCourseCard />}
      </div>
      {filter !== 'all' && !list.length && <p className="bm-lede">{t(filter === 'done' ? 'ui.noneDone' : 'ui.noneDoing')}</p>}
    </div>
  );
};

export default CoursesPage;
