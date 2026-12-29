import React, { useMemo, useState } from 'react';
import { useCourseContext } from '../store/useCourseStore';
import { b } from '../lib/b';
import { Words } from '../components/brand/Words';
import { CourseCard, Seg } from '../components/shell/CourseCard';

const MarketplacePage: React.FC = () => {
  const { marketplaceCourses, t } = useCourseContext();
  const [filter, setFilter] = useState('');
  const categories = useMemo(() => [...new Set(marketplaceCourses.map((c) => c.category).filter(Boolean))], [marketplaceCourses]);
  const list = marketplaceCourses.filter((c) => !filter || c.category === filter);
  return (
    <div className={b('pg wrap')}>
      <div className="bm-title">
        <h1><Words text={t('ui.nav.explore')} /></h1>
        <Seg label={t('ui.filter')} value={filter} onChange={setFilter} items={[['', t('ui.all')], ...categories.map((c) => [c, c] as [string, string])]} />
      </div>
      <div className="bm-grid">{list.map((c) => <CourseCard key={c.id} course={c} />)}</div>
    </div>
  );
};

export default MarketplacePage;
