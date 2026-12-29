import React, { useRef, useState } from 'react';
import { Download, Loader2, LogOut, RotateCcw, Trash2, Upload } from 'lucide-react';
import { AccessibilitySettings } from '../types';
import { useCourseContext } from '../store/useCourseStore';
import { useLanguage } from '../contexts/LanguageContext';
import { b } from '../lib/b';
import { shrinkImage, readImageFile } from '../lib/images';
import { getTheme, setTheme, Theme } from '../lib/theme';
import { connectGoogle, disconnectGoogle, getGoogleEmail, isGoogleConfigured, isGoogleConnected } from '../services/googleAuth';
import { Words } from '../components/brand/Words';
import { Seg } from '../components/shell/CourseCard';
import { Confirm } from '../components/shell/Overlays';
import { useShell } from '../components/shell/ShellContext';

const Row: React.FC<{ label: string; desc?: string; children?: React.ReactNode }> = ({ label, desc, children }) => (
  <div className="bm-set"><div><b>{label}</b>{desc && <small>{desc}</small>}</div>{children}</div>
);
const Tog: React.FC<{ label: string; desc?: string; on: boolean; set: (on: boolean) => void }> = ({ label, desc, on, set }) => (
  <Row label={label} desc={desc}><button className="bm-tog" role="switch" aria-checked={on} aria-label={label} onClick={() => set(!on)} /></Row>
);

const SettingsPage: React.FC = () => {
  const { currentUser, updateUserProfile, accessibility: a, updateAccessibility, resetAccessibility, preferences, updatePreferences, resetPreferences, courses, workspaces, studyLog, logout, resetAll } = useCourseContext();
  const { language, setLanguage, t } = useLanguage();
  const { toast } = useShell();
  const [tab, setTab] = useState('general');
  const [theme, setThemeState] = useState<Theme>(getTheme);
  const [name, setName] = useState(currentUser?.name || '');
  const [email, setEmail] = useState(currentUser?.email || '');
  const [google, setGoogle] = useState(isGoogleConnected() ? getGoogleEmail() || '' : null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [asking, setAsking] = useState<'' | 'reset' | 'delete'>('');
  const file = useRef<HTMLInputElement>(null);
  if (!currentUser) return null;

  const acc = (k: keyof AccessibilitySettings, key: string) => (
    <Tog key={k} label={t(`settings.accessibility.${key}`)} desc={t(`settings.accessibility.${key}Desc`)} on={!!a[k]} set={(on) => updateAccessibility({ [k]: on })} />
  );
  const picture = async (f?: File) => {
    if (!f) return;
    try { updateUserProfile({ avatar: await shrinkImage(await readImageFile(f), 256, 0.85) }); } catch { toast(t('ui.notImage')); }
  };
  const link = async () => {
    if (google !== null) { disconnectGoogle(); setGoogle(null); return; }
    setBusy(true); setError('');
    try { setGoogle((await connectGoogle()).email || ''); } catch { setError(t('settings.googleConnectFailed')); }
    setBusy(false);
  };
  const save = () => {
    const data = { user: currentUser, courses, workspaces, studyLog, accessibility: a, preferences, exportedAt: new Date().toISOString() };
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    Object.assign(document.createElement('a'), { href: url, download: `blackmind-${new Date().toISOString().slice(0, 10)}.json` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast(t('ui.dataSaved'));
  };
  const saveProfile = () => {
    const n = name.trim() || currentUser.name;
    setName(n);
    updateUserProfile({ name: n, email: email.trim(), initials: n.split(/\s+/).map((x) => x[0]).join('').slice(0, 2).toUpperCase() });
  };

  return (
    <div className={b('pg wrap')}>
      <div className="bm-title"><h1><Words text={t('settings.title')} /></h1></div>
      <div style={{ margin: '32px 0' }}><Seg label={t('settings.title')} value={tab} onChange={setTab} items={['general', 'appearance', 'accessibility', 'integrations', 'data'].map((k) => [k, t(`settings.tabs.${k}`)])} /></div>
      <div className={b('list narrow')}>
        {tab === 'general' && (
          <>
            <div className="bm-set">
              <span className="bm-me bm-big-me">{currentUser.avatar ? <img src={currentUser.avatar} alt="" /> : currentUser.initials}</span>
              <div><b>{t('ui.picture')}</b></div>
              <button className={b('btn soft')} onClick={() => file.current?.click()}><Upload size={18} />{t('ui.import')}</button>
              {currentUser.avatar && <button className="bm-sq" onClick={() => updateUserProfile({ avatar: undefined })} aria-label={t('ui.removePicture')}><Trash2 size={20} /></button>}
              <input ref={file} type="file" accept="image/*" hidden onChange={(e) => { picture(e.target.files?.[0]); e.target.value = ''; }} />
            </div>
            <div className="bm-set"><label className="bm-field" style={{ flex: 1 }}><span>{t('ui.name')}</span><input className="bm-inp" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} onBlur={saveProfile} /></label></div>
            <div className="bm-set"><label className="bm-field" style={{ flex: 1 }}><span>{t('ui.yourEmail')}</span><input className="bm-inp" type="email" value={email} onChange={(e) => setEmail(e.target.value)} onBlur={saveProfile} /></label></div>
            <Row label={t('settings.language')}><Seg label={t('settings.language')} value={language} onChange={(k) => setLanguage(k as any)} items={[['fr', 'Français'], ['en', 'English']]} /></Row>
            <Tog label={t('ui.helpButton')} desc={t('ui.helpButtonDesc')} on={preferences.showAiAssistant} set={(on) => updatePreferences({ showAiAssistant: on })} />
            <Row label={t('settings.logout')} desc={t('ui.logoutDesc')}><button className={b('btn soft')} onClick={logout}><LogOut size={18} />{t('settings.logout')}</button></Row>
          </>
        )}
        {tab === 'appearance' && (
          <>
            <Row label={t('ui.theme')}><Seg label={t('ui.theme')} value={theme} onChange={(k) => { setTheme(k as Theme); setThemeState(k as Theme); }} items={[['dark', t('settings.dark')], ['light', t('settings.light')], ['oled', t('ui.pureBlack')]]} /></Row>
            <Row label={t('settings.font')}>
              <select className="bm-inp bm-sel" aria-label={t('settings.font')} value={a.fontFamily} onChange={(e) => updateAccessibility({ fontFamily: e.target.value as any })}>
                {[['default', 'fontDefault'], ['serif', 'fontSerif'], ['monospace', 'fontMono'], ['dyslexic', 'fontDyslexic']].map(([k, l]) => <option key={k} value={k}>{t(`settings.appearance.${l}`)}</option>)}
              </select>
            </Row>
            {acc('reduceMotion', 'motion')}
          </>
        )}
        {tab === 'accessibility' && (
          <>
            {([['dyslexiaMode', 'dyslexia'], ['highContrast', 'contrast'], ['simplifiedReading', 'falc'], ['audioReading', 'audioReading'], ['adhdFocusMode', 'adhd'], ['keyboardNav', 'keyboard'], ['reduceMotion', 'motion'], ['highlightLinks', 'links']] as [keyof AccessibilitySettings, string][]).map(([k, l]) => acc(k, l))}
            <Row label={t('settings.accessibility.daltonism')} desc={t('settings.accessibility.daltonismDesc')}>
              <select className="bm-inp bm-sel" aria-label={t('settings.accessibility.daltonism')} value={a.colorBlindMode} onChange={(e) => updateAccessibility({ colorBlindMode: e.target.value as any })}>
                {[['none', 'colorNone'], ['protanopia', 'protanopia'], ['deuteranopia', 'deuteranopia'], ['tritanopia', 'tritanopia']].map(([k, l]) => <option key={k} value={k}>{t(`settings.accessibility.${l}`)}</option>)}
              </select>
            </Row>
            <Row label={t('settings.accessibility.textSize')} desc={`${Math.round(a.textSize * 100)} %`}><input className="bm-rng" type="range" min="0.8" max="1.5" step="0.1" aria-label={t('settings.accessibility.textSize')} value={a.textSize} onChange={(e) => updateAccessibility({ textSize: Number(e.target.value) })} /></Row>
            <Row label={t('ui.lineSpacing')} desc={String(a.lineHeight)}><input className="bm-rng" type="range" min="1.2" max="2.2" step="0.1" aria-label={t('ui.lineSpacing')} value={a.lineHeight} onChange={(e) => updateAccessibility({ lineHeight: Number(e.target.value) })} /></Row>
            <Row label={t('ui.letterSpacing')} desc={`${a.letterSpacing} px`}><input className="bm-rng" type="range" min="0" max="3" step="0.5" aria-label={t('ui.letterSpacing')} value={a.letterSpacing} onChange={(e) => updateAccessibility({ letterSpacing: Number(e.target.value) })} /></Row>
            <div><button className={b('btn soft')} onClick={() => { resetAccessibility(); toast(t('ui.resetDone')); }}><RotateCcw size={18} />{t('settings.accessibility.reset')}</button></div>
          </>
        )}
        {tab === 'integrations' && (
          <>
            <Row label="Google Docs & Drive" desc={google !== null ? t('settings.connectedAs', { email: google || 'Google' }) : t(isGoogleConfigured() ? 'settings.googleDesc' : 'ui.googleOff')}>
              {isGoogleConfigured() && <button className={b(google !== null ? 'btn soft' : 'btn')} disabled={busy} onClick={link}>{busy && <Loader2 size={18} className="bm-spin" />}{t(google !== null ? 'settings.disconnect' : 'settings.connectGoogle')}</button>}
            </Row>
            {error && <p className="bm-err" role="alert">{error}</p>}
            <p className="bm-fine">{t('settings.googleScopeNote')}</p>
          </>
        )}
        {tab === 'data' && (
          <>
            <p className="bm-dim" style={{ marginBottom: 10 }}>{t('ui.dataText')}</p>
            <Row label={t('settings.exportData')} desc={t('ui.exportDataDesc')}><button className={b('btn soft')} onClick={save}><Download size={18} />{t('ui.export')}</button></Row>
            <Row label={t('ui.resetSettings')} desc={t('ui.resetSettingsDesc')}><button className={b('btn soft')} onClick={() => setAsking('reset')}><RotateCcw size={18} />{t('ui.reset')}</button></Row>
            <Row label={t('ui.eraseAll')} desc={t('ui.eraseAllDesc')}><button className={b('btn soft bad')} onClick={() => setAsking('delete')}><Trash2 size={18} />{t('ui.erase')}</button></Row>
          </>
        )}
      </div>
      <Confirm open={asking === 'reset'} onClose={() => setAsking('')} title={t('ui.resetAsk')} text={t('ui.resetSettingsDesc')} action={t('ui.reset')} onConfirm={() => { resetAccessibility(); resetPreferences(); setTheme('dark'); setThemeState('dark'); toast(t('ui.resetDone')); }} />
      <Confirm open={asking === 'delete'} onClose={() => setAsking('')} title={t('ui.eraseAsk')} text={t('ui.eraseText')} action={t('ui.erase')} onConfirm={resetAll} />
    </div>
  );
};

export default SettingsPage;
