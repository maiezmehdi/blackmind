
import React, { createContext, useContext, useState, useCallback, useEffect, useMemo, useRef } from 'react';
import { Course, UserProfile, Workspace, Language, AccessibilitySettings, AppPreferences } from '../types';
import { useLanguage } from '../contexts/LanguageContext';
import { DEMO_COURSES } from '../data/demoCourses';
import { doneIds, withDone } from '../lib/course';
import { uid } from '../lib/b';
import { clearCourses, readJson, saveCourses, writeJson, writeText } from '../lib/storage';

// A course has no real per-lesson duration data, so activity/goal progress is
// estimated using a flat reading-time assumption per lesson visited.
export const MINUTES_PER_LESSON = 8;

// Local calendar day: a lesson finished at 11 pm counts for that evening.
export const dayKey = (d: Date): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export interface WeeklyGoal {
  id: string;
  title: string;
  target: number;
  unit: 'lessons' | 'minutes';
}

interface CourseContextType {
  courses: Course[];
  marketplaceCourses: Course[];
  workspaces: Workspace[];
  currentUser: UserProfile | null;
  isAuthenticated: boolean;
  activeCourse: Course | null;
  language: Language;
  accessibility: AccessibilitySettings;
  preferences: AppPreferences;
  studyLog: Record<string, number>;
  weeklyGoals: WeeklyGoal[];

  // Helpers
  t: (key: string, variables?: any) => string;
  setLanguage: (lang: Language) => void;
  updateAccessibility: (settings: Partial<AccessibilitySettings>) => void;
  resetAccessibility: () => void;
  updatePreferences: (prefs: Partial<AppPreferences>) => void;
  resetPreferences: () => void;
  completeLesson: (courseId: string, lessonId: string) => void;
  patchCourse: (id: string, change: (c: Course) => Course) => void;
  openCourse: (course: Course) => string;
  resetAll: () => Promise<void>;
  saveFailed: boolean;
  addWeeklyGoal: (title: string, target: number, unit: 'lessons' | 'minutes') => void;
  removeWeeklyGoal: (id: string) => void;

  setActiveCourse: (course: Course | null) => void;
  addCourse: (course: Course, at?: number) => void;
  updateCourse: (course: Course) => void;
  deleteCourse: (id: string) => void;
  remixCourse: (courseId: string) => Course | null;
  buyCourse: (course: Course) => Course;
  sellCourse: (courseId: string, price: string) => void;
  
  // User Actions
  signup: (name: string, email: string) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  logout: () => void;
  updateUserProfile: (profile: Partial<UserProfile>) => void;
  
  // Workspace Actions
  addWorkspace: (name: string, visibility: 'public' | 'private') => void;
  deleteWorkspace: (id: string) => void;
  addMember: (workspaceId: string, email: string) => void;
  removeMember: (workspaceId: string, userId: string) => void;
}

const DEFAULT_PREFERENCES: AppPreferences = {
  notifications: {
    email: true,
    push: false,
    aiUpdates: true,
  },
  showAiAssistant: true,
};

const DEFAULT_ACCESSIBILITY: AccessibilitySettings = {
  dyslexiaMode: false,
  highContrast: false,
  simplifiedReading: false,
  colorBlindMode: 'none',
  keyboardNav: false,
  audioReading: false,
  adhdFocusMode: false,
  textSize: 1,
  lineHeight: 1.5,
  letterSpacing: 0,
  reduceMotion: false,
  highlightLinks: false,
  fontFamily: 'default'
};

const MOCKUP_WORKSPACES: Workspace[] = [
  {
    id: 'ws-1',
    name: 'Mon équipe',
    visibility: 'private',
    ownerId: 'user-1',
    createdAt: new Date(),
    members: [],
  }
];

// Sample courses from earlier versions held one placeholder sentence. Drop them
// from saved libraries, the real starter courses replace them, but only when
// they are exactly as shipped: anything the author touched is theirs.
const fingerprint = (c: Course): number => {
  let h = 5381;
  for (const ch of c.title + JSON.stringify(c.modules)) h = ((h * 33) ^ ch.charCodeAt(0)) >>> 0;
  return h;
};
const SHIPPED: Record<string, number> = { 'mock-1': 1414608496, 'mock-2': 4253255996, 'mock-3': 2150706686 };
const isPlaceholder = (c: Course): boolean => {
  if (c.id in SHIPPED) return fingerprint(c) === SHIPPED[c.id];
  const lessons = c.modules.flatMap((m) => m.lessons || []);
  const [text, picture] = lessons[0]?.content || [];
  return c.modules.length === 1 && lessons.length === 1 && lessons[0].content?.length === 2 && picture?.type === 'image'
    && text?.value === `# Bienvenue dans ${c.title}\n\nMerci d'avoir acheté ce cours. Ce contenu a été généré pour vous donner un aperçu de la structure.`;
};

const STARTER = 'cosmos';
const firstLibrary = (): Course[] => DEMO_COURSES.filter((c) => c.id === STARTER);
export const prepareCourses = (saved: Course[] | null): Course[] => {
  if (!saved) return firstLibrary();
  const kept = saved.filter((c) => c && c.id && Array.isArray(c.modules) && !isPlaceholder(c));
  return kept.length < saved.length && !kept.some((c) => c.id === STARTER) ? [...kept, ...firstLibrary()] : kept;
};

const CourseContext = createContext<CourseContextType | undefined>(undefined);

export const CourseProvider = ({ children, initialCourses }: { children?: React.ReactNode; initialCourses: Course[] }) => {
  const [courses, setCourses] = useState<Course[]>(initialCourses);

  const [workspaces, setWorkspaces] = useState<Workspace[]>(() => readJson('blackmind_workspaces', MOCKUP_WORKSPACES));
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(() => readJson<UserProfile | null>('blackmind_user', null));

  const { language, setLanguage, t } = useLanguage();

  const [accessibility, setAccessibility] = useState<AccessibilitySettings>(() => ({ ...DEFAULT_ACCESSIBILITY, ...readJson('blackmind_accessibility', {}) }));
  const [preferences, setPreferences] = useState<AppPreferences>(() => ({ ...DEFAULT_PREFERENCES, ...readJson('blackmind_preferences', {}) }));
  const [activeCourse, setActiveCourse] = useState<Course | null>(null);
  const [studyLog, setStudyLog] = useState<Record<string, number>>(() => readJson('blackmind_study_log', {}));
  const [weeklyGoals, setWeeklyGoals] = useState<WeeklyGoal[]>(() => readJson('blackmind_weekly_goals', []));
  const [saveFailed, setSaveFailed] = useState(false);

  // Catalogue: the starter courses plus whatever the author put on sale.
  const marketplaceCourses = useMemo(
    () => [...courses.filter((c) => (c.isMarketplace || c.published) && !c.demo), ...DEMO_COURSES],
    [courses],
  );

  // Saved shortly after the last change, and right away when the tab closes.
  const unsaved = useRef<Course[] | null>(null);
  const flush = useCallback(async () => {
    const list = unsaved.current;
    if (!list) return;
    unsaved.current = null;
    setSaveFailed(!(await saveCourses(list)));
  }, []);
  const firstSave = useRef(true);
  useEffect(() => {
    if (firstSave.current) { firstSave.current = false; return; }
    unsaved.current = courses;
    const id = setTimeout(flush, 350);
    return () => clearTimeout(id);
  }, [courses, flush]);
  useEffect(() => {
    const hide = () => { if (document.visibilityState === 'hidden') flush(); };
    document.addEventListener('visibilitychange', hide);
    window.addEventListener('pagehide', flush);
    return () => { document.removeEventListener('visibilitychange', hide); window.removeEventListener('pagehide', flush); };
  }, [flush]);

  useEffect(() => { writeJson('blackmind_study_log', studyLog); }, [studyLog]);
  useEffect(() => { writeJson('blackmind_weekly_goals', weeklyGoals); }, [weeklyGoals]);
  useEffect(() => { writeJson('blackmind_workspaces', workspaces); }, [workspaces]);
  useEffect(() => { if (currentUser) writeJson('blackmind_user', currentUser); else writeText('blackmind_user', null); }, [currentUser]);
  useEffect(() => { writeJson('blackmind_accessibility', accessibility); }, [accessibility]);
  useEffect(() => { writeJson('blackmind_preferences', preferences); }, [preferences]);

  const updatePreferences = useCallback((prefs: Partial<AppPreferences>) => {
    setPreferences(prev => ({
      ...prev,
      ...prefs,
      notifications: { ...prev.notifications, ...(prefs.notifications || {}) },
    }));
  }, []);

  const resetPreferences = useCallback(() => {
    setPreferences(DEFAULT_PREFERENCES);
  }, []);

  const updateAccessibility = useCallback((settings: Partial<AccessibilitySettings>) => {
    setAccessibility(prev => ({ ...prev, ...settings }));
  }, []);

  const resetAccessibility = useCallback(() => {
    setAccessibility(DEFAULT_ACCESSIBILITY);
  }, []);

  // No server yet: a profile lives in this browser only, so there is no
  // password to ask for.
  const signup = useCallback(async (name: string, email: string) => {
    const clean = name.trim() || email.split('@')[0];
    setCurrentUser({
      id: uid('user-'),
      name: clean,
      initials: clean.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase(),
      color: 'bg-gemini-accent',
      email: email.trim(),
      subscription: 'free',
    });
  }, []);

  const loginWithGoogle = useCallback(async () => {
    const { connectGoogle } = await import('../services/googleAuth');
    const { email } = await connectGoogle();
    if (!email) throw new Error('no_email');
    await signup(email.split('@')[0].replace(/[._-]+/g, ' ').replace(/\b\w/g, (x) => x.toUpperCase()), email);
  }, [signup]);

  const logout = useCallback(() => {
    setCurrentUser(null);
    writeText('blackmind_user', null);
  }, []);

  const addCourse = useCallback((course: Course, at = 0) => {
    setCourses(prev => {
      const exists = prev.find(c => c.id === course.id);
      if (exists) return prev.map(c => c.id === course.id ? course : c);
      return [...prev.slice(0, at), course, ...prev.slice(at)];
    });
  }, []);

  const buyCourse = useCallback((course: Course) => {
    // Clone the course to the user's library
    const newCourse: Course = {
      ...course,
      id: uid(`${course.id}-`),
      originalCourseId: course.id,
      progress: 0,
      completed: [],
      lastLessonId: undefined,
      demo: false,
      isMarketplace: false, // It is now a user course
      published: false,
    };
    setCourses(prev => [newCourse, ...prev]);
    return newCourse;
  }, []);

  // Opens a catalogue course from the user's own library, adding it the first time.
  const openCourse = useCallback((course: Course): string => {
    const own = courses.find((c) => c.id === course.id) || courses.find((c) => c.originalCourseId === course.id || c.title === course.title);
    return (own || buyCourse(course)).id;
  }, [courses, buyCourse]);

  const sellCourse = useCallback((courseId: string, price: string) => {
    setCourses((prev) => prev.map((c) => (c.id === courseId ? { ...c, price, isMarketplace: true, published: true } : c)));
  }, []);

  const patchCourse = useCallback((id: string, change: (c: Course) => Course) => {
    setCourses((prev) => prev.map((c) => (c.id === id ? change(c) : c)));
  }, []);

  // A lesson counts once it is finished, not when it is opened.
  const completeLesson = useCallback((courseId: string, lessonId: string) => {
    const course = courses.find((c) => c.id === courseId);
    if (!course || doneIds(course).has(lessonId)) return;
    patchCourse(courseId, (c) => withDone(c, doneIds(c).add(lessonId)));
    const today = dayKey(new Date());
    setStudyLog((prev) => ({ ...prev, [today]: (prev[today] || 0) + 1 }));
  }, [courses, patchCourse]);

  const resetAll = useCallback(async () => {
    unsaved.current = null;
    try { Object.keys(localStorage).filter((k) => k.startsWith('blackmind_')).forEach((k) => localStorage.removeItem(k)); } catch { /* unavailable */ }
    await clearCourses();
    window.location.hash = '#/login';
    window.location.reload();
  }, []);

  const updateCourse = useCallback((updatedCourse: Course) => {
    setCourses(prev => prev.map(c => c.id === updatedCourse.id ? updatedCourse : c));
    if (activeCourse?.id === updatedCourse.id) setActiveCourse(updatedCourse);
  }, [activeCourse]);

  const deleteCourse = useCallback((id: string) => {
    setCourses(prev => prev.filter(c => c.id !== id));
    if (activeCourse?.id === id) setActiveCourse(null);
  }, [activeCourse]);

  const remixCourse = useCallback((courseId: string) => {
    if (!currentUser) return null;
    const original = courses.find(c => c.id === courseId);
    if (!original || !original.allowRemix) return null;

    const remixed: Course = {
      ...original,
      id: `remix-${Math.random().toString(36).substr(2, 9)}`,
      title: `${original.title} (Remix)`,
      progress: 0,
      completed: [],
      lastLessonId: undefined,
      demo: false,
      isMarketplace: false,
      published: false,
      author: currentUser.name,
      originalCourseId: original.id,
      collaborators: [],
      workspace: undefined
    };
    
    setCourses(prev => [remixed, ...prev]);
    return remixed;
  }, [courses, currentUser]);

  const updateUserProfile = useCallback((updates: Partial<UserProfile>) => {
    setCurrentUser(prev => prev ? ({ ...prev, ...updates }) : null);
  }, []);

  const addWorkspace = useCallback((name: string, visibility: 'public' | 'private') => {
    if (!currentUser) return;
    const newWorkspace: Workspace = {
      id: Math.random().toString(36).substr(2, 9),
      name,
      visibility,
      ownerId: currentUser.id,
      createdAt: new Date(),
      members: [
        { userId: currentUser.id, role: 'owner', joinedAt: new Date(), profile: currentUser }
      ]
    };
    setWorkspaces(prev => [...prev, newWorkspace]);
  }, [currentUser]);

  const deleteWorkspace = useCallback((id: string) => {
    setWorkspaces(prev => prev.filter(w => w.id !== id));
    // Un-assign courses that lived in this workspace rather than deleting
    // them — the workspace is just a collaboration grouping, not ownership.
    setCourses(prev => prev.map(c => c.workspace === id ? { ...c, workspace: undefined } : c));
  }, []);

  // Members are contacts kept on this device: they are offered as recipients
  // when a course is sent. Shared access needs online accounts.
  const addMember = useCallback((workspaceId: string, email: string) => {
    const clean = email.trim();
    const name = clean.split('@')[0].replace(/[._-]+/g, ' ').replace(/\b\w/g, (x) => x.toUpperCase());
    const profile: UserProfile = { id: uid('user-'), name, initials: name.slice(0, 2).toUpperCase(), color: '', email: clean, subscription: 'free' };
    setWorkspaces((prev) => prev.map((w) => (w.id !== workspaceId || w.members.some((m) => m.profile.email === clean) ? w
      : { ...w, members: [...w.members, { userId: profile.id, role: 'viewer', joinedAt: new Date(), profile }] })));
  }, []);

  const removeMember = useCallback((workspaceId: string, userId: string) => {
    setWorkspaces((prev) => prev.map((w) => (w.id === workspaceId ? { ...w, members: w.members.filter((m) => m.userId !== userId) } : w)));
  }, []);

  const addWeeklyGoal = useCallback((title: string, target: number, unit: 'lessons' | 'minutes') => {
    const goal: WeeklyGoal = { id: Math.random().toString(36).substr(2, 9), title, target, unit };
    setWeeklyGoals(prev => [...prev, goal]);
  }, []);

  const removeWeeklyGoal = useCallback((id: string) => {
    setWeeklyGoals(prev => prev.filter(g => g.id !== id));
  }, []);

  return React.createElement(
    CourseContext.Provider,
    { value: { 
      courses, 
      marketplaceCourses,
      activeCourse, 
      language,
      setLanguage,
      accessibility,
      updateAccessibility,
      resetAccessibility,
      preferences,
      updatePreferences,
      resetPreferences,
      studyLog,
      weeklyGoals,
      completeLesson,
      patchCourse,
      openCourse,
      resetAll,
      saveFailed,
      addWeeklyGoal,
      removeWeeklyGoal,
      t,
      setActiveCourse, 
      addCourse, 
      updateCourse, 
      deleteCourse, 
      remixCourse,
      buyCourse,
      sellCourse,
      workspaces,
      currentUser,
      isAuthenticated: !!currentUser,
      signup,
      loginWithGoogle,
      logout,
      updateUserProfile,
      addWorkspace,
      deleteWorkspace,
      addMember,
      removeMember,
    } },
    children
  );
};

export const useCourseContext = () => {
  const context = useContext(CourseContext);
  if (!context) throw new Error('useCourseContext must be used within a CourseProvider');
  return context;
};
