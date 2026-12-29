import { Course } from '../types';
import { flat } from '../lib/course';
import { buildCourseEmailHtml } from './emailTemplate';

type T = (key: string, vars?: any) => string;

export const isEmail = (s: string): boolean => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.trim());

const toBase64 = (blob: Blob): Promise<string> =>
  new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(',')[1] || '');
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });

// Sends the course with its PDF attached. The PDF is a bonus: if it cannot be
// built or is too big for the mail function (4.5 MB), the e-mail still goes out.
export const sendCourse = async (course: Course, to: string, note: string, t: T): Promise<{ withPdf: boolean }> => {
  const text = [note, '', t('create.emailBodyIntro', { title: course.title }), course.description || ''].filter(Boolean).join('\n');
  const html = buildCourseEmailHtml({
    title: course.title, description: course.description || '', note,
    eyebrow: t('create.emailEyebrow'), footer: t('create.emailFooter'), programLabel: t('create.emailProgramLabel'),
    modules: course.modules.map((m) => ({ title: m.title, meta: m.lessons.length === 1 ? t('create.emailLessonCountOne') : t('create.emailLessonCountMany', { count: m.lessons.length }) })),
  });
  let attachments: { filename: string; content: string }[] | undefined;
  if (flat(course).length) {
    try {
      const { buildCoursePdfBlob, buildCourseDocxBlob, slugify } = await import('./exportService');
      // Arabic, Chinese or Japanese courses go out as Word files.
      const [blob, ext] = await buildCoursePdfBlob(course).then((x) => [x, 'pdf'] as const, async () => [await buildCourseDocxBlob(course), 'docx'] as const);
      if (blob.size < 3_000_000) attachments = [{ filename: `${slugify(course.title)}.${ext}`, content: await toBase64(blob) }];
    } catch (e: any) {
      console.warn('[email] PDF attachment skipped:', e?.message || e);
    }
  }
  const res = await fetch('/api/send-email', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ to: to.trim(), subject: t('create.emailSubject', { title: course.title }), text, html, ...(attachments ? { attachments } : {}) }),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data?.error || `HTTP ${res.status}`);
  }
  return { withPdf: !!attachments };
};
