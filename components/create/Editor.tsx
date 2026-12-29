import React, { useEffect, useRef, useState } from 'react';
import { BookOpen, Briefcase, ChevronDown, Copy, Download, Euro, GripVertical, Loader2, Mail, MoreHorizontal, Plus, Shuffle, Sparkles, Trash2, Upload } from 'lucide-react';
import { BlockType, ContentBlock, Course, Lesson } from '../../types';
import { useCourseContext } from '../../store/useCourseStore';
import { b, isCalm, uid } from '../../lib/b';
import { flat, minutesFor } from '../../lib/course';
import { readImageFile } from '../../lib/images';
import { makeBlock, refineBlock, refineText } from '../../services/courseBuilder';
import Art from '../brand/Art';
import { useRemoveCourse } from '../shell/CourseCard';
import { Confirm, Menu } from '../shell/Overlays';
import { useShell } from '../shell/ShellContext';
import { AiAsk, AiSheet } from './aiActions';
import BlockEditor, { Passage } from './BlockEditor';
import { goBack, BLANK, dropLesson, dropModule, insertLesson, mapBlock, mapLesson, mapModule, moveBlock, moveLesson, newLesson, newModule } from './courseEdit';
import { AddSheet, EmailSheet, ExportSheet, SellSheet, WorkspaceSheet } from './Sheets';

interface Props {
  course: Course;
  lang: string;
  busy: Set<string>; // lessons being written
  change: (f: (c: Course) => Course, undoText?: string) => void;
  onWrite: (ids: string[]) => void;
  onImprove: (lessonId: string, ask: AiAsk) => void; // '' = the whole course
  onCover: () => void;
  coverBusy: boolean;
  onPublish: () => void;
}

const Editor: React.FC<Props> = ({ course, lang, busy, change, onWrite, onImprove, onCover, coverBusy, onPublish }) => {
  const { remixCourse, t } = useCourseContext();
  const { go, toast } = useShell();
  const remove = useRemoveCourse();
  const [open, setOpen] = useState('');
  const [block, setBlock] = useState('');
  const [working, setWorking] = useState<Set<string>>(new Set());
  const [rewritten, setRewritten] = useState('');
  const [menu, setMenu] = useState<HTMLElement | null>(null);
  const [sheet, setSheet] = useState('');
  const [aiFor, setAiFor] = useState<string | null>(null);
  const [adding, setAdding] = useState<Lesson | null>(null);
  const [asking, setAsking] = useState<string | null>(null);
  const stack = useRef<HTMLDivElement>(null);
  const cover = useRef<HTMLInputElement>(null);
  const latest = useRef(course);
  latest.current = course;
  const all = flat(course);
  const pending = all.filter((x) => x.lesson.pending && !busy.has(x.lesson.id));
  const mark = (id: string, on: boolean) => setWorking((s) => { const n = new Set(s); if (on) n.add(id); else n.delete(id); return n; });

  const refine = async (lesson: Lesson, x: ContentBlock, instruction: string, passage?: Passage) => {
    mark(x.id, true);
    try {
      if (passage) {
        const before = latest.current;
        const out = await refineText(passage.text, `${instruction} This is a passage taken from a longer text: keep its form (a phrase stays a phrase) and add no title.`, lang);
        if (!out || !passage.put(out)) throw new Error('passage lost');
        toast(t('ui.textChanged'), () => change((c) => goBack(before, c)));
        mark(x.id, false);
        return;
      }
      const next = await refineBlock(x, instruction, lang);
      change((c) => mapBlock(c, lesson.id, x.id, () => next), t(x.type === 'image' ? 'ui.imageChanged' : 'ui.textChanged'));
      // An open block stays open, so actions can be chained.
      if (x.type === 'text') setRewritten(x.id);
    } catch (e: any) { console.warn('[refine]', e?.message || e); toast(t('ui.aiFailed')); }
    mark(x.id, false);
  };

  const add = async (lesson: Lesson, type: BlockType, topic: string | null, after?: string) => {
    if (topic === null) {
      const x: ContentBlock = { id: uid('b-'), type, value: structuredClone(BLANK[type] ?? '') };
      change((c) => mapLesson(c, lesson.id, (l) => ({ ...l, pending: false, content: [...l.content, x] })));
      setBlock(x.id);
      return;
    }
    const id = `new-${lesson.id}`;
    mark(id, true);
    try {
      const x = await makeBlock(type, topic, lesson, course.title, lang);
      change((c) => mapLesson(c, lesson.id, (l) => { const at = l.content.findIndex((y) => y.id === after); const content = [...l.content]; content.splice(at < 0 ? content.length : at + 1, 0, x); return { ...l, pending: false, content }; }), t('ui.added', { type: t(`ui.type.${type}`) }));
      setTimeout(() => stack.current?.querySelector(`[data-block="${x.id}"]`)?.scrollIntoView({ block: 'center', behavior: isCalm() ? 'instant' as ScrollBehavior : 'smooth' }), 60);
    } catch (e: any) { console.warn('[add block]', e?.message || e); toast(t('ui.aiFailed')); }
    mark(id, false);
  };

  const move = (from: number, to: number, step = false) => {
    if (to < 0 || to >= all.length || from === to) return;
    change((c) => moveLesson(c, from, to, step), t('ui.orderChanged'));
    if (step) setTimeout(() => stack.current?.querySelectorAll<HTMLElement>('.bm-grip')[flat(latest.current).findIndex((x) => x.lesson.id === all[from].lesson.id)]?.focus());
  };

  // Drag a lesson: the others make room as it passes.
  const grab = (e: React.PointerEvent<HTMLButtonElement>, from: number) => {
    if (e.button) return;
    const grip = e.currentTarget;
    const rows = [...(stack.current?.querySelectorAll<HTMLElement>('.bm-les') || [])];
    const row = rows[from];
    const y0 = e.clientY; const s0 = window.scrollY;
    const box = rows.map((r) => { const q = r.getBoundingClientRect(); return { top: q.top + s0, h: q.height }; });
    let to = from; let y = y0; let raf = 0; let moved = false;
    grip.setPointerCapture(e.pointerId);
    const paint = () => {
      const d = y - y0 + window.scrollY - s0;
      const mid = box[from].top + box[from].h / 2 + d;
      to = from;
      box.forEach((r, j) => {
        if (j < from && mid < r.top + r.h / 2) to = Math.min(to, j);
        if (j > from && mid > r.top + r.h / 2) to = Math.max(to, j);
      });
      row.style.transform = `translateY(${d}px) scale(1.02)`;
      rows.forEach((r, j) => { if (j !== from) r.style.transform = j > from && j <= to ? `translateY(${-box[from].h - 8}px)` : j < from && j >= to ? `translateY(${box[from].h + 8}px)` : ''; });
    };
    const roll = () => {
      const speed = y < 110 ? -10 : y > window.innerHeight - 170 ? 10 : 0;
      if (moved && speed) { window.scrollBy(0, speed); paint(); }
      raf = requestAnimationFrame(roll);
    };
    const onMove = (ev: PointerEvent) => {
      y = ev.clientY;
      if (!moved && Math.abs(y - y0) < 4) return;
      if (!moved) { moved = true; row.classList.add('bm-drag'); }
      paint();
    };
    const end = (keep: boolean) => {
      cancelAnimationFrame(raf);
      grip.removeEventListener('pointermove', onMove); grip.removeEventListener('pointerup', drop); grip.removeEventListener('pointercancel', cancel);
      row.classList.remove('bm-drag');
      rows.forEach((r) => { r.style.transition = 'none'; r.style.transform = ''; requestAnimationFrame(() => { r.style.transition = ''; }); });
      if (keep && moved && to !== from) move(from, to);
    };
    const drop = () => end(true);
    const cancel = () => end(false);
    raf = requestAnimationFrame(roll);
    grip.addEventListener('pointermove', onMove); grip.addEventListener('pointerup', drop); grip.addEventListener('pointercancel', cancel);
  };

  useEffect(() => { if (rewritten) { const id = setTimeout(() => setRewritten(''), 2500); return () => clearTimeout(id); } }, [rewritten]);

  const importCover = async (f?: File) => {
    if (!f) return;
    try { const url = await readImageFile(f); change((c) => ({ ...c, image: url }), t('ui.coverImported')); } catch { toast(t('ui.notImage')); }
  };
  const duplicate = () => { const c = remixCourse(course.id); if (c) go(`/create?editId=${c.id}`); };
  const preview = (e: React.MouseEvent) => go(`/learn/${course.id}`, (e.currentTarget.closest('.bm-stage') as HTMLElement)?.querySelector<HTMLElement>('.bm-cov'));

  let n = -1;
  return (
    <>
      <div className="bm-cov">
        <Art course={course} />
        <div className="bm-tools">
          <button className="bm-btn" onClick={onCover} disabled={coverBusy}>{coverBusy ? <Loader2 size={20} className="bm-spin" /> : <Shuffle size={20} />}{t('common.generate')}</button>
          <button className="bm-btn" onClick={() => cover.current?.click()}><Upload size={20} />{t('ui.import')}</button>
          <input ref={cover} type="file" accept="image/*" hidden onChange={(e) => { importCover(e.target.files?.[0]); e.target.value = ''; }} />
        </div>
      </div>
      <div className="bm-head">
        <input aria-label={t('ui.courseTitle')} value={course.title} maxLength={120} placeholder={t('ui.courseTitle')} onChange={(e) => change((c) => ({ ...c, title: e.target.value }))} />
        <textarea className="bm-desc" aria-label={t('ui.courseDescription')} rows={2} value={course.description} placeholder={t('ui.courseDescription')} onChange={(e) => change((c) => ({ ...c, description: e.target.value }))} />
        <button className={b('btn soft')} onClick={preview}><BookOpen size={20} />{t('ui.read')}</button>
        <button className={b('btn soft')} onClick={() => setAiFor('')} disabled={busy.size > 0 || !all.some((x) => !x.lesson.pending)}><Sparkles size={20} />{t('ui.aiTitle')}</button>
        <button className="bm-btn" onClick={onPublish} disabled={!all.some((x) => !x.lesson.pending)}>{t('common.publish')}</button>
        <button className="bm-sq" onClick={(e) => setMenu(e.currentTarget)} aria-label={t('ui.moreOptions')} aria-haspopup="true"><MoreHorizontal size={22} /></button>
      </div>
      {pending.length > 0 && (
        <div className={b('set warn')}><div><b>{t('ui.pendingLessons', { n: pending.length })}</b></div><button className="bm-btn" onClick={() => onWrite(pending.map((x) => x.lesson.id))}>{t('ui.writeThem')}</button></div>
      )}

      <div ref={stack}>
        {course.modules.map((m, mi) => (
          <section key={m.id} aria-label={m.title}>
            <div className="bm-mod">
              <input aria-label={t('create.moduleTitle')} value={m.title} placeholder={t('create.moduleTitle')} onChange={(e) => change((c) => mapModule(c, m.id, (x) => ({ ...x, title: e.target.value })))} />
              <button className="bm-sq" aria-label={t('ui.addLessonTo', { title: m.title })} onClick={() => { const l = newLesson(t('create.newLesson')); change((c) => insertLesson(c, m.id, l)); setOpen(l.id); }}><Plus size={22} /></button>
              <button className="bm-sq" aria-label={t('ui.deleteModule', { title: m.title })} onClick={() => (m.lessons.length ? setAsking(m.id) : change((c) => dropModule(c, m.id), t('ui.moduleDeleted')))}><Trash2 size={20} /></button>
            </div>
            <div className="bm-stack">
              {m.lessons.map((l) => {
                n += 1;
                const i = n;
                const isOpen = open === l.id;
                const writing = busy.has(l.id);
                return (
                  <div key={l.id} className={b(`les ${isOpen ? 'op' : ''}`)}>
                    <div className="bm-lh">
                      <button
                        className="bm-grip" aria-label={t('ui.moveLesson', { title: l.title })} onPointerDown={(e) => grab(e, i)}
                        onKeyDown={(e) => { if (/^Arrow(Up|Down)$/.test(e.key)) { e.preventDefault(); move(i, i + (e.key === 'ArrowUp' ? -1 : 1), true); } }}
                      ><GripVertical size={22} /></button>
                      <button className="bm-open" aria-expanded={isOpen} onClick={() => { setOpen(isOpen ? '' : l.id); setBlock(''); }}>
                        <span>{l.title || t('create.newLesson')}</span>
                        <span className="bm-lesmeta">{writing ? t('ui.writing') : l.pending ? t('ui.toWrite') : t('ui.minutes', { n: minutesFor(l) })}</span>
                        {writing ? <Loader2 size={20} className="bm-spin" /> : <ChevronDown size={20} />}
                      </button>
                    </div>
                    {isOpen && (
                      <div className="bm-txt">
                        <input className="bm-lt" aria-label={t('ui.lessonTitle')} value={l.title} placeholder={t('ui.lessonTitle')} onChange={(e) => change((c) => mapLesson(c, l.id, (x) => ({ ...x, title: e.target.value })))} />
                        {!l.pending && l.content.length > 0 && <div className="bm-add"><button className="bm-aib" disabled={busy.size > 0} onClick={() => setAiFor(l.id)}><Sparkles size={18} />{t('ui.aiLesson')}</button></div>}
                        {l.pending && !writing && <div className="bm-note"><p>{l.goal || t('ui.notWritten')}</p><div><button className="bm-btn" onClick={() => onWrite([l.id])}>{t('ui.writeLesson')}</button></div></div>}
                        {l.content.map((x, k) => (
                          <BlockEditor
                            key={x.id} block={x} course={course} open={block === x.id} busy={working.has(x.id) || writing} fresh={rewritten === x.id} first={k === 0} last={k === l.content.length - 1}
                            onOpen={() => setBlock(x.id)} onClose={() => setBlock('')}
                            onChange={(f, text) => change((c) => mapBlock(c, l.id, x.id, f), text)}
                            onRefine={(text, passage) => { const now = flat(latest.current).find((y) => y.lesson.id === l.id)?.lesson; const bl = now?.content.find((y) => y.id === x.id); if (now && bl) refine(now, bl, text, passage); }}
                            onMake={(type, topic) => { const now = flat(latest.current).find((y) => y.lesson.id === l.id)?.lesson; if (now) add(now, type, topic, x.id); }}
                            onMove={(d) => change((c) => mapLesson(c, l.id, (y) => moveBlock(y, x.id, d)))}
                            onDuplicate={() => change((c) => mapLesson(c, l.id, (y) => ({ ...y, content: y.content.flatMap((z) => (z.id === x.id ? [z, { ...structuredClone(z), id: uid('b-') }] : [z])) })), t('ui.duplicated'))}
                            onDelete={() => { setBlock(''); change((c) => mapLesson(c, l.id, (y) => ({ ...y, content: y.content.filter((z) => z.id !== x.id) })), t('ui.removed')); }}
                          />
                        ))}
                        {working.has(`new-${l.id}`) && <p className="bm-qz" role="status"><Loader2 size={20} className="bm-spin" />{t('ui.adding')}</p>}
                        <div className="bm-add">
                          <button onClick={() => setAdding(l)}><Plus size={18} />{t('ui.addSomething')}</button>
                          {!l.pending && !l.content.length && <button onClick={() => onWrite([l.id])}>{t('ui.writeLesson')}</button>}
                          <button onClick={() => { setOpen(''); change((c) => dropLesson(c, l.id), t('ui.lessonDeleted')); }}><Trash2 size={18} />{t('ui.deleteLesson')}</button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            {mi === course.modules.length - 1 && <div className="bm-add bm-addm"><button onClick={() => change((c) => ({ ...c, modules: [...c.modules, newModule(t('ui.newModule'), [])] }))}><Plus size={18} />{t('create.addModule')}</button></div>}
          </section>
        ))}
        {!course.modules.length && <div className="bm-add bm-addm"><button onClick={() => change((c) => ({ ...c, modules: [newModule(t('ui.newModule'), [])] }))}><Plus size={18} />{t('create.addModule')}</button></div>}
      </div>

      <Menu
        anchor={menu} onClose={() => setMenu(null)} label={t('ui.moreOptions')}
        items={[
          { label: t('create.menuEmail'), icon: Mail, run: () => setSheet('mail') },
          { label: t('ui.export'), icon: Download, run: () => setSheet('export') },
          { label: t('create.menuShare'), icon: Briefcase, run: () => setSheet('space') },
          { label: t('ui.sell'), icon: Euro, run: () => setSheet('sell') },
          { label: t('ui.duplicate'), icon: Copy, run: duplicate, hidden: !course.allowRemix },
          { label: t('common.delete'), icon: Trash2, bad: true, run: () => { go('/courses'); remove(course); } },
        ]}
      />
      {aiFor !== null && <AiSheet course={course} start={aiFor} onClose={() => setAiFor(null)} onRun={onImprove} />}
      {sheet === 'mail' && <EmailSheet open onClose={() => setSheet('')} course={course} />}
      {sheet === 'export' && <ExportSheet open onClose={() => setSheet('')} course={course} />}
      {sheet === 'space' && <WorkspaceSheet open onClose={() => setSheet('')} course={course} />}
      {sheet === 'sell' && <SellSheet open onClose={() => setSheet('')} course={course} />}
      <AddSheet open={!!adding} onClose={() => setAdding(null)} lessonTitle={adding?.title || ''} onAdd={(type, topic) => adding && add(flat(latest.current).find((x) => x.lesson.id === adding.id)?.lesson || adding, type, topic)} />
      <Confirm
        open={!!asking} onClose={() => setAsking(null)} action={t('common.delete')}
        title={t('ui.deleteModuleAsk')} text={t('ui.deleteModuleText', { n: course.modules.find((m) => m.id === asking)?.lessons.length || 0 })}
        onConfirm={() => { const id = asking!; change((c) => dropModule(c, id), t('ui.moduleDeleted')); }}
      />
    </>
  );
};

export default Editor;
