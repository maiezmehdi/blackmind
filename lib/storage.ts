import { Course } from '../types';

// localStorage can be blocked (private mode), full, or hold a half-written
// value. None of that may take the whole app down.
export const readJson = <T,>(key: string, fallback: T): T => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
};

export const writeJson = (key: string, value: unknown): boolean => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (e) {
    console.warn(`[storage] could not save ${key}`, e);
    return false;
  }
};

export const readText = (key: string): string | null => {
  try { return localStorage.getItem(key); } catch { return null; }
};
export const writeText = (key: string, value: string | null): void => {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch { /* storage unavailable */ }
};

// Courses carry pictures, which overflow localStorage (about 5 MB) after a
// couple of generated courses. They live in IndexedDB instead.
const DB = 'blackmind';
const STORE = 'kv';
const COURSES = 'courses';

const open = (): Promise<IDBDatabase> =>
  new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error('blocked'));
  });

const run = async <T,>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest): Promise<T> => {
  const db = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const req = fn(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(req.result as T);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
};

// First run after the change: read the courses the previous version kept in
// localStorage. That copy is left alone, so nothing is lost if this fails.
export const loadCourses = async (): Promise<Course[] | null> => {
  try {
    const saved = await run<Course[] | undefined>('readonly', (s) => s.get(COURSES));
    if (Array.isArray(saved)) return saved;
  } catch (e) {
    console.warn('[storage] IndexedDB unavailable, using localStorage', e);
  }
  const old = readJson<Course[] | null>('blackmind_courses', null);
  return Array.isArray(old) ? old : null;
};

export const saveCourses = async (courses: Course[]): Promise<boolean> => {
  try {
    await run('readwrite', (s) => s.put(courses, COURSES));
    return true;
  } catch {
    return writeJson('blackmind_courses', courses);
  }
};

export const clearCourses = async (): Promise<void> => {
  try { await run('readwrite', (s) => s.delete(COURSES)); } catch { /* nothing stored */ }
  writeText('blackmind_courses', null);
};
