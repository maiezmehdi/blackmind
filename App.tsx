import { LanguageProvider, useLanguage } from "./contexts/LanguageContext";
import React, { useEffect } from 'react';
import { HashRouter as Router, Routes, Route, useLocation, Navigate } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { CourseProvider, useCourseContext } from './store/useCourseStore';
import { applyTheme } from './lib/theme';
import { Course } from './types';
import Shell from './components/shell/Shell';
import { ShellProvider } from './components/shell/ShellContext';
import HomePage from './pages/HomePage';
import CoursesPage from './pages/CoursesPage';
import LearnPage from './pages/LearnPage';
import ProgressPage from './pages/ProgressPage';
import MarketplacePage from './pages/MarketplacePage';
import AuthPage from './pages/AuthPage';

// The editor brings the AI libraries with it: it loads just after the first
// screen instead of holding it back.
const loadCreate = () => import('./pages/CreatePage');
const loadSettings = () => import('./pages/SettingsPage');
const CreatePage = React.lazy(loadCreate);
const SettingsPage = React.lazy(loadSettings);
const WorkspacesPage = React.lazy(() => import('./pages/WorkspacesPage'));
const PricingPage = React.lazy(() => import('./pages/PricingPage'));
if (typeof window !== 'undefined') window.addEventListener('load', () => setTimeout(() => { loadCreate().catch(() => {}); loadSettings().catch(() => {}); }, 1200), { once: true });

const ProtectedRoute = ({ children }: { children?: React.ReactNode }) => {
  const { isAuthenticated } = useCourseContext();
  return isAuthenticated ? <>{children}</> : <Navigate to="/login" replace />;
};

const AppLayout = ({ children }: { children?: React.ReactNode }) => {
  const { accessibility } = useCourseContext();
  return (
    <MotionConfig reducedMotion={accessibility.reduceMotion ? 'always' : 'user'}>
      <ShellProvider><Shell>{children}</Shell></ShellProvider>
    </MotionConfig>
  );
};

const AppContent = () => {
  const location = useLocation();
  const { accessibility } = useCourseContext();

  // Global Theme Logic
  useEffect(() => {
    applyTheme();
  }, [location.pathname]); // Re-run on navigation to ensure it stays applied


  useEffect(() => {
    const body = document.body;
    const html = document.documentElement;

    body.classList.remove(
      'mode-dyslexia', 'mode-contrast', 'mode-falc', 'reduce-motion', 'mode-links', 'mode-audio', 'mode-focus',
      'mode-keyboard-nav', 'font-serif', 'font-monospace', 'font-dyslexic',
    );
    html.classList.remove('mode-colorblind-protanopia', 'mode-colorblind-deuteranopia', 'mode-colorblind-tritanopia');

    if (accessibility.dyslexiaMode) body.classList.add('mode-dyslexia');
    if (accessibility.highContrast) body.classList.add('mode-contrast');
    if (accessibility.simplifiedReading) body.classList.add('mode-falc');
    if (accessibility.reduceMotion) body.classList.add('reduce-motion');
    if (accessibility.highlightLinks) body.classList.add('mode-links');
    if (accessibility.audioReading) body.classList.add('mode-audio');
    if (accessibility.adhdFocusMode) body.classList.add('mode-focus');
    if (accessibility.keyboardNav) body.classList.add('mode-keyboard-nav');
    if (accessibility.fontFamily !== 'default') body.classList.add(`font-${accessibility.fontFamily}`);
    if (accessibility.colorBlindMode !== 'none') html.classList.add(`mode-colorblind-${accessibility.colorBlindMode}`);

    html.style.setProperty('--app-font-scale', accessibility.textSize.toString());
    html.style.setProperty('--app-line-height', accessibility.lineHeight.toString());
    html.style.setProperty('--app-letter-spacing', accessibility.letterSpacing.toString());

  }, [accessibility]);

  return (
    <Routes>
      <Route path="/login" element={<AuthPage />} />
      <Route path="*" element={
        <ProtectedRoute>
          <AppLayout>
            <React.Suspense fallback={null}>
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/courses" element={<CoursesPage />} />
              <Route path="/create" element={<CreatePage />} />
              <Route path="/marketplace" element={<MarketplacePage />} />
              <Route path="/learn/:id" element={<LearnPage />} />
              <Route path="/progress" element={<ProgressPage />} />
              <Route path="/workspaces" element={<WorkspacesPage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="/pricing" element={<PricingPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
            </React.Suspense>
          </AppLayout>
        </ProtectedRoute>
      } />
    </Routes>
  );
};

const App = ({ initialCourses }: { initialCourses: Course[] }) => (
  <Router>
    <LanguageProvider>
      <CourseProvider initialCourses={initialCourses}>
        <AppContent />
      </CourseProvider>
    </LanguageProvider>
  </Router>
);

export default App;
