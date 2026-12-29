import React, { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useCourseContext } from '../store/useCourseStore';
import { useLanguage } from '../contexts/LanguageContext';
import { b, nb } from '../lib/b';
import { isGoogleConfigured } from '../services/googleAuth';
import { isEmail } from '../services/sendCourse';
import Mark from '../components/brand/Mark';
import { Words } from '../components/brand/Words';
import { Seg } from '../components/shell/CourseCard';

// There is no account server yet: this is a profile on this device, so no
// password is asked for.
const AuthPage: React.FC = () => {
  const { currentUser, signup, loginWithGoogle, t } = useCourseContext();
  const { language, setLanguage } = useLanguage();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (currentUser) return <Navigate to="/" replace />;
  const google = async () => {
    setBusy(true); setError('');
    try { await loginWithGoogle(); } catch { setError(t('settings.googleConnectFailed')); }
    setBusy(false);
  };
  return (
    <main className={b('auth wrap')}>
      <div className="bm-auth-l">
        <Mark size={220} />
        <h1><Words text={t('ui.homeTitle')} /></h1>
      </div>
      <form className="bm-form" onSubmit={(e) => { e.preventDefault(); if (name.trim() && (!email || isEmail(email))) signup(name.trim(), email.trim()); }}>
        <p className="bm-dim">{nb(t('ui.profileText'))}</p>
        <label className="bm-field"><span>{t('ui.name')}</span><input className="bm-inp" autoFocus required autoComplete="name" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} /></label>
        <label className="bm-field"><span>{t('ui.emailOptional')}</span><input className="bm-inp" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <button className="bm-btn" disabled={!name.trim()}>{t('ui.enter')}</button>
        {isGoogleConfigured() && <button type="button" className={b('btn soft')} disabled={busy} onClick={google}>{busy && <Loader2 size={20} className="bm-spin" />}{t('auth.googleButton')}</button>}
        {error && <p className="bm-err" role="alert">{error}</p>}
        <div><Seg label={t('settings.language')} value={language} onChange={(k) => setLanguage(k as any)} items={[['fr', 'Français'], ['en', 'English']]} /></div>
      </form>
    </main>
  );
};

export default AuthPage;
