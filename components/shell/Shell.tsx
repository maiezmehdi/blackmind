import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { BarChart2, Briefcase, Compass, Crown, HelpCircle, Home, Layers, LogOut, Search, Settings } from 'lucide-react';
import { useCourseContext } from '../../store/useCourseStore';
import { b } from '../../lib/b';
import Mark from '../brand/Mark';
import HelpModal from '../Shared/HelpModal';
import { Menu } from './Overlays';
import Palette from './Palette';
import { useShell } from './ShellContext';

// Like the side panel button of a chat app: folds what surrounds the page.
const FoldButton: React.FC = () => {
  const { t } = useCourseContext();
  const { panel, folded, fold } = useShell();
  const label = t(`ui.fold.${folded ? 'show' : 'hide'}.${panel}`);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key === '.') { e.preventDefault(); fold(!folded); } };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [fold, folded]);
  return (
    <button className="bm-fold" data-panel={panel} aria-expanded={!folded} aria-label={label} title={label} onClick={() => fold(!folded)}>
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        <rect x="3" y="4.5" width="18" height="15" rx="4" /><rect className="bm-bar" x="5.500" y="7" width="4.500" height="10" rx="1.500" />
      </svg>
    </button>
  );
};

const TopBar: React.FC = () => {
  const { currentUser, preferences, logout, t } = useCourseContext();
  const { go, setPaletteOpen } = useShell();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [help, setHelp] = useState(false);
  const mac = /Mac|iPhone|iPad/.test(navigator.platform);
  return (
    <header className="bm-top">
      <Link to="/" className={b('home plain')} aria-label={t('ui.homeLabel')} onClick={(e) => { if (e.metaKey || e.ctrlKey) return; e.preventDefault(); go('/'); }}>
        <Mark size={34} /><span>Blackmind</span>
      </Link>
      <FoldButton />
      <button className="bm-find" onClick={() => setPaletteOpen(true)} aria-label={t('ui.find')}>
        <Search size={22} strokeWidth={1.8} /><span>{t('ui.find')}</span><kbd>{mac ? '⌘ K' : 'Ctrl K'}</kbd>
      </button>
      {preferences.showAiAssistant && (
        <button className="bm-sq" onClick={() => setHelp(true)} aria-label={t('ui.help')}><HelpCircle size={22} strokeWidth={1.8} /></button>
      )}
      <button className="bm-me" onClick={(e) => setAnchor(e.currentTarget)} aria-label={t('ui.account')} aria-haspopup="true">
        {currentUser?.avatar ? <img src={currentUser.avatar} alt="" /> : (currentUser?.initials || '?').slice(0, 2)}
      </button>
      <Menu
        anchor={anchor}
        onClose={() => setAnchor(null)}
        label={t('ui.account')}
        top={<p className="bm-who"><b>{currentUser?.name}</b><small>{currentUser?.email}</small></p>}
        items={[
          { label: t('nav.workspaces'), icon: Briefcase, run: () => go('/workspaces') },
          { label: t('nav.pricing'), icon: Crown, run: () => go('/pricing') },
          { label: t('nav.settings'), icon: Settings, run: () => go('/settings') },
          { label: t('ui.help'), icon: HelpCircle, run: () => setHelp(true) },
          { label: t('ui.logout'), icon: LogOut, run: logout },
        ]}
      />
      <HelpModal isOpen={help} onClose={() => setHelp(false)} />
    </header>
  );
};

const Dock: React.FC = () => {
  const { pathname } = useLocation();
  const { t } = useCourseContext();
  const { go, setSlot, claimed, newCourse, folded } = useShell();
  const nav = useRef<HTMLDivElement>(null);
  const items: [string, string, React.ElementType][] = [
    ['/', t('ui.nav.home'), Home], ['/courses', t('ui.nav.courses'), Layers],
    ['/marketplace', t('ui.nav.explore'), Compass], ['/progress', t('ui.nav.progress'), BarChart2],
  ];

  // The white tile slides under the current page.
  useLayoutEffect(() => {
    const box = nav.current;
    if (!box) return;
    const place = () => {
      const on = box.querySelector<HTMLElement>('[aria-current]');
      box.style.setProperty('--ix', `${on?.offsetLeft || 0}px`);
      box.style.setProperty('--iw', `${on?.offsetWidth || 0}px`);
    };
    place();
    document.fonts?.ready.then(place);
    window.addEventListener('resize', place);
    // The buttons regain their width over half a second when the bar unfolds.
    const later = setTimeout(place, 540);
    return () => { clearTimeout(later); window.removeEventListener('resize', place); };
  }, [pathname, claimed, folded, t]);

  const button = ([to, label, Icon]: [string, string, React.ElementType]) => (
    <button key={to} onClick={() => go(to)} aria-current={pathname === to ? 'page' : undefined}><Icon size={22} strokeWidth={1.8} /><span>{label}</span></button>
  );
  return (
    <nav className={b(claimed ? 'dock wide' : 'dock')} aria-label={t('ui.navigation')}>
      {!claimed && (
        <div className="bm-d-nav" ref={nav}>
          <i className="bm-ind" />
          {items.slice(0, 2).map(button)}
          <button className="bm-make" onClick={newCourse} aria-label={t('ui.newCourse')}><Mark size={36} /></button>
          {items.slice(2).map(button)}
        </div>
      )}
      <div ref={setSlot} />
    </nav>
  );
};

const ToastBar: React.FC = () => {
  const { currentToast, hideToast } = useShell();
  const { t } = useCourseContext();
  const kept = useRef(currentToast);
  if (currentToast) kept.current = currentToast;
  const show = kept.current;
  return (
    <div className={b(`toast ${currentToast ? 'on' : ''}`)} role="status">
      <span>{show?.text}</span>
      {show?.undo && <button tabIndex={currentToast ? 0 : -1} onClick={() => { hideToast(); show.undo?.(); }}>{t('ui.undo')}</button>}
    </div>
  );
};

const Shell: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <>
    <TopBar />
    <main className="bm-main" tabIndex={-1}>{children}</main>
    <Dock />
    <ToastBar />
    <Palette />
  </>
);

export default Shell;
