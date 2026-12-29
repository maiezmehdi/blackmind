import React from 'react';
import { Check } from 'lucide-react';
import { useCourseContext } from '../store/useCourseStore';
import { b, nb } from '../lib/b';
import { Words } from '../components/brand/Words';

// Payments are not connected yet: the page says so instead of simulating one.
const PricingPage: React.FC = () => {
  const { t } = useCourseContext();
  const plans: [string, number][] = [['free', 4], ['creator', 4], ['architect', 4]];
  return (
    <div className={b('pg wrap')}>
      <h1><Words text={t('ui.pricing')} /></h1>
      <p className="bm-lede">{nb(t('ui.pricingText'))}</p>
      <div className="bm-plans">
        {plans.map(([k, n], i) => (
          <section key={k} className={i === 0 ? 'bm-on' : ''}>
            <h2>{t(`pricing.plans.${k}.name`)}</h2>
            <p>{nb(t(`pricing.plans.${k}.desc`))}</p>
            <p className="bm-big">{t(`pricing.plans.${k}.price`)} €<small> {t('ui.perMonth')}</small></p>
            <ul>{Array.from({ length: n }, (_, j) => <li key={j}><Check size={20} />{nb(t(`ui.plan.${k}${j + 1}`))}</li>)}</ul>
            <b>{t(i === 0 ? 'ui.planNow' : 'ui.planSoon')}</b>
          </section>
        ))}
      </div>
    </div>
  );
};

export default PricingPage;
