import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { FileText, Undo2 } from 'lucide-react';
import { ContentBlock, Course } from '../types';
import { useCourseContext } from '../store/useCourseStore';
import { b, isCalm, nb } from '../lib/b';
import { flat } from '../lib/course';
import { keepText, readDraft, startDraft } from '../lib/draft';
import { readText, writeText } from '../lib/storage';
import { briefFor, courseFromPlan, detectLang, drawCover, EditOp, fillMedia, keepMedia, missingMedia, lessonAsText, makeBlock, Plan, planCourse, planEdit, pool, refineBlock, translateTitles, WRITERS, writeLesson } from '../services/courseBuilder';
import { slowPictures } from '../services/ai';
import { sendCourse } from '../services/sendCourse';
import Composer from '../components/brand/Composer';
import Mark from '../components/brand/Mark';
import Party from '../components/brand/Party';
import { Bricks } from '../components/brand/Words';
import { AiAsk } from '../components/create/aiActions';
import Editor from '../components/create/Editor';
import Live from '../components/create/Live';
import { goBack, dropLesson, dropModule, insertLesson, mapBlock, mapLesson, mapModule, newLesson, newModule } from '../components/create/courseEdit';
import { begin, Build, getSession, history, openSession, patchSession, renameSession, runBuild, say, Session, stopBuild, useSession } from '../components/create/session';
import { mailError, MailCard, MailPlan, useContacts } from '../components/create/Sheets';
import { DockSlot, useShell } from '../components/shell/ShellContext';

const ACTIVE = 'blackmind_active_course_id';

const CreatePage: React.FC = () => {
  const { courses, addCourse, patchCourse, deleteCourse, remixCourse, currentUser, language, t } = useCourseContext();
  const { go, toast, hideToast, fold } = useShell();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const contacts = useContacts();
  const draftId = params.get('new');
  const editId = params.get('editId');
  const sid = editId || draftId || '';
  const session = useSession(sid);
  const course = courses.find((c) => c.id === editId);
  const [text, setText] = useState('');
  const [tab, setTab] = useState<'chat' | 'cours'>(editId ? 'cours' : 'chat');
  const [party, setParty] = useState(false);
  const thread = useRef<HTMLDivElement>(null);
  const latest = useRef(courses);
  latest.current = courses;
  const find = (id: string) => latest.current.find((c) => c.id === id);

  const failure = useCallback((e: any): string => {
    if (e?.code === 'no_key') return t('ui.noAi');
    return t(e?.code === 'quota' ? 'ui.aiDay' : e?.code === 'busy' ? 'ui.aiQuota' : 'ui.aiFailedLong');
  }, [t]);

  const mailNow = useCallback(async (id: string, plan: MailPlan, c: Course) => {
    patchSession(id, { mail: { ...plan, state: 'sending' } });
    try { await sendCourse(c, plan.to, plan.note, t); patchSession(id, { mail: { ...plan, state: 'sent' } }); }
    catch (e) { patchSession(id, { mail: { ...plan, state: 'ask', error: mailError(e, t) } }); }
  }, [t]);

  const build = async (c: Course, plan: Plan, s: Session) => {
    const r = await runBuild(c, plan, { lang: s.lang, source: s.source?.text, patch: patchCourse, patience: s.auto ? 40000 : 6000, finalTitle: t(s.lang === language ? 'ui.finalQuiz' : s.lang === 'en' ? 'ui.finalQuizEn' : 'ui.finalQuizFr') });
    if (r.stopped) {
      patchSession(c.id, (x) => ({ build: null, mail: x.mail?.state === 'sent' ? x.mail : null }));
      if (r.written) say(c.id, { text: t('ui.stoppedKept', { n: r.written }) });
      return;
    }
    if (!r.written) {
      patchSession(c.id, { build: null, mail: null });
      say(c.id, { text: `${failure(r.error)} ${t('ui.planKept')}`, bad: true });
      return;
    }
    patchSession(c.id, { build: null });
    say(c.id, { text: `${r.failed ? t('ui.readyBut', { n: r.failed }) : t('ui.ready', { n: r.written })}${slowPictures() ? ` ${t('ui.picturesLater')}` : ''}`, suggestions: [1, 2, 3].map((n) => t(`ui.next${n}`)) });
    const mail = getSession(c.id)?.mail;
    if (mail?.state === 'armed') mailNow(c.id, mail, r.course);
  };

  const ask = async (id: string, message: string) => {
    const s = getSession(id);
    if (!s) return;
    const past = history(s);
    const lang = detectLang(message, s.lang);
    patchSession(id, { thinking: true, lang });
    say(id, { me: true, text: message });
    const ctrl = begin(id);
    try {
      const reply = await planCourse(message, past, { lang, force: s.auto, source: s.source?.text, signal: ctrl.signal, onDraft: (draft) => patchSession(id, (x) => (JSON.stringify(x.draft) === JSON.stringify(draft) ? {} : { draft })) });
      if (ctrl.signal.aborted) return;
      if (reply.commentary || !reply.plan) say(id, { text: reply.commentary || t('ui.tellMore'), suggestions: reply.plan ? undefined : reply.suggestions });
      patchSession(id, { thinking: false, draft: undefined });
      if (!reply.plan) return;
      const c = courseFromPlan(reply.plan, currentUser?.name || '', lang);
      addCourse(c);
      renameSession(id, c.id);
      if (s.auto) patchSession(c.id, { mail: { state: 'ask', to: contacts[0]?.email || '', note: t('create.autoDefaultNote') } });
      const here = new URLSearchParams(window.location.hash.split('?')[1] || '').get('new') === id;
      if (here) { navigate(`/create?editId=${c.id}`, { replace: true }); setTab(s.auto ? 'chat' : 'cours'); }
      build(c, reply.plan, getSession(c.id)!);
    } catch (e: any) {
      if (ctrl.signal.aborted) return;
      console.warn('[create]', e?.message || e);
      patchSession(id, { thinking: false, draft: undefined });
      say(id, { text: failure(e), bad: true, retry: message });
    }
  };

  // Which conversation this address opens.
  useEffect(() => {
    if (draftId) {
      if (getSession(draftId)) return;
      const d = readDraft(draftId);
      if (!d) { navigate('/', { replace: true }); return; }
      openSession(draftId, { topic: d.text, auto: !!d.auto, source: d.source, lang: language });
      ask(draftId, d.text);
      return;
    }
    const prompt = params.get('prompt');
    if (prompt) { navigate(startDraft({ text: prompt }), { replace: true }); return; }
    const remix = params.get('remixId');
    if (remix) { const c = remixCourse(remix); navigate(c ? `/create?editId=${c.id}` : '/courses', { replace: true }); return; }
    if (!editId) { const last = readText(ACTIVE); navigate(last && find(last) ? `/create?editId=${last}` : '/', { replace: true }); return; }
    if (!find(editId)) { if (!getSession(editId)) navigate('/courses', { replace: true }); return; }
    writeText(ACTIVE, editId);
    openSession(editId, { lang: find(editId)!.language || language });
    const c = find(editId)!;
    if (!getSession(editId)?.build && !c.demo) fillMedia(missingMedia(c), c.language || language, () => !find(editId), (l, k, value) => patchCourse(editId, (y) => mapBlock(y, l, k, (z) => (z.value ? z : { ...z, value }))));
  }, [draftId, editId, params]); // eslint-disable-line react-hooks/exhaustive-deps

  useLayoutEffect(() => { const el = thread.current; if (el) el.scrollTo({ top: el.scrollHeight, behavior: isCalm() ? 'instant' as ScrollBehavior : 'smooth' }); }, [session?.msgs.length, session?.thinking, session?.mail?.state]);

  // On a phone, the page of the course comes forward as soon as it has a plan.
  const planned = !!session?.draft?.modules.length;
  useEffect(() => { if (planned && !session?.auto) setTab('cours'); }, [planned]); // eslint-disable-line react-hooks/exhaustive-deps

  // The conversation comes back as soon as a message is sent.
  useEffect(() => { if (session?.thinking) fold(false); }, [session?.thinking]); // eslint-disable-line react-hooks/exhaustive-deps

  const change = useCallback((f: (c: Course) => Course, undoText?: string) => {
    if (!editId) return;
    const before = find(editId);
    patchCourse(editId, f);
    if (undoText && before) toast(undoText, () => patchCourse(editId, (c) => goBack(before, c)));
    else hideToast();
  }, [editId, patchCourse, toast, hideToast]); // eslint-disable-line react-hooks/exhaustive-deps

  // Writes or rewrites lessons side by side; each one's pictures follow at once.
  const write = async (id: string, jobs: { lessonId: string; instruction?: string }[], to?: string): Promise<number> => {
    patchSession(id, (s) => ({ busy: [...s.busy, ...jobs.map((j) => j.lessonId)] }));
    let ok = 0;
    await pool(jobs, WRITERS, async ({ lessonId, instruction }) => {
        const c = find(id);
        const x = flat(c).find((y) => y.lesson.id === lessonId);
        if (c && x) {
          try {
            const lang = to || c.language || getSession(id)?.lang || language;
            const old = x.lesson.content;
            // A lesson with no text of its own, like the final quiz, keeps its shape.
            const small = instruction && old.length && !old.some((y) => y.type === 'text');
            const again = (y: ContentBlock) => (typeof y.value === 'object' && y.value ? refineBlock(y, instruction!, lang) : Promise.resolve(y));
            const out = small ? await Promise.all(old.map(again)) : await writeLesson(briefFor(c, x.module.title, x.lesson), { lang, instruction, current: instruction && old.length ? lessonAsText(x.lesson) : undefined });
            const content = small ? out : keepMedia(old, out);
            if (to && !small) await Promise.all(content.map(async (y, k) => { if (y.type === 'overview') content[k] = await again(y); }));
            patchCourse(id, (k) => mapLesson(k, lessonId, (l) => ({ ...l, content, pending: false })));
            fillMedia(content.map((block) => ({ lessonId, block })), getSession(id)?.lang || language, () => false, (l, k, value) => patchCourse(id, (y) => mapBlock(y, l, k, (z) => ({ ...z, value }))));
            ok++;
          } catch (e: any) { console.warn('[lesson]', e?.message || e); }
        }
        patchSession(id, (s) => ({ busy: s.busy.filter((k) => k !== lessonId) }));
    });
    return ok;
  };

  // One action on a lesson, or on every lesson, from the "Improve with AI" sheet.
  const improve = async (lessonId: string, { label, instruction, lang }: AiAsk) => {
    if (!course) return;
    const id = course.id;
    const before = course;
    const chosen = flat(course).filter((x) => !x.lesson.pending && x.lesson.content.length && (!lessonId || x.lesson.id === lessonId));
    if (!chosen.length) return;
    say(id, { me: true, text: `${label} · ${lessonId ? chosen[0].lesson.title : t('ui.wholeCourse')}` });
    toast(t('ui.improving', { n: chosen.length }));
    let good = true;
    const heads = async () => {
      if (!lang) return;
      const texts: Record<string, string> = Object.fromEntries(chosen.map((x) => [x.lesson.id, x.lesson.title]));
      if (!lessonId) { texts.title = before.title; texts.description = before.description; before.modules.forEach((m) => { texts[m.id] = m.title; }); }
      try {
        const out = await translateTitles(texts, instruction);
        patchCourse(id, (c) => ({
          ...c, title: out.title || c.title, description: out.description || c.description, language: lessonId ? c.language : lang,
          modules: c.modules.map((m) => ({ ...m, title: out[m.id] || m.title, lessons: m.lessons.map((l) => ({ ...l, title: out[l.id] || l.title })) })),
        }));
      } catch (e: any) { good = false; console.warn('[titles]', e?.message || e); }
    };
    const [n] = await Promise.all([write(id, chosen.map((x) => ({ lessonId: x.lesson.id, instruction })), lang), heads()]);
    good = good && n === chosen.length;
    if (!find(id)) return;
    say(id, { text: t(good ? 'ui.changeDone' : n ? 'ui.changePartly' : 'ui.aiFailedLong'), undo: n ? before : undefined, bad: !good });
    toast(t(good ? 'ui.changeDone' : n ? 'ui.changePartly' : 'ui.aiFailed'), n ? () => patchCourse(id, (c) => goBack(before, c)) : undefined);
  };

  const redraw = async (prompt?: string) => {
    if (!course) return;
    const id = course.id;
    patchSession(id, { coverBusy: true });
    try {
      const image = await drawCover(prompt || `Cover picture for a course called "${course.title}". ${course.description}`, Math.floor(Math.random() * 9999));
      const before = find(id)?.image;
      patchCourse(id, (c) => ({ ...c, image }));
      toast(t('ui.coverChanged'), () => patchCourse(id, (c) => ({ ...c, image: before })));
    } catch (e: any) { console.warn('[cover]', e?.message || e); toast(t('ui.coverFailed')); }
    patchSession(id, { coverBusy: false });
  };

  const apply = async (id: string, ops: EditOp[]): Promise<boolean> => {
    const jobs: { lessonId: string; instruction?: string }[] = [];
    const later: Promise<unknown>[] = [];
    let good = true;
    for (const o of ops) {
      const patch = (f: (c: Course) => Course) => patchCourse(id, f);
      if (o.op === 'course') patch((c) => ({ ...c, title: o.title || c.title, description: o.description || c.description }));
      if (o.op === 'retitle') patch((c) => mapLesson(mapModule(c, o.id, (m) => ({ ...m, title: o.title })), o.id, (l) => ({ ...l, title: o.title })));
      if (o.op === 'delete') patch((c) => dropModule(dropLesson(c, o.id), o.id));
      if (o.op === 'move') patch((c) => { const l = flat(c).find((x) => x.lesson.id === o.lessonId)?.lesson; return l ? insertLesson(dropLesson(c, l.id), o.moduleId, l, o.position) : c; });
      if (o.op === 'add_lesson') {
        const l = newLesson(o.title, o.goal || o.title);
        patch((c) => { const at = c.modules.find((m) => m.id === o.moduleId)?.lessons.findIndex((x) => x.id === o.after) ?? -1; return insertLesson(c, o.moduleId, l, at < 0 ? undefined : at + 1); });
        jobs.push({ lessonId: l.id });
      }
      if (o.op === 'add_module') {
        const m = newModule(o.title, o.lessons.filter((l) => l?.title).map((l) => newLesson(l.title, l.goal || l.title)));
        patch((c) => ({ ...c, modules: [...c.modules, m] }));
        m.lessons.forEach((l) => jobs.push({ lessonId: l.id }));
      }
      if (o.op === 'rewrite') jobs.push({ lessonId: o.lessonId, instruction: o.instruction });
      if (o.op === 'cover') later.push(redraw(o.prompt));
      if (o.op === 'add_block') {
        const x = flat(find(id)).find((y) => y.lesson.id === o.lessonId);
        if (x) {
          patchSession(id, (s) => ({ busy: [...s.busy, o.lessonId] }));
          later.push(makeBlock(o.type, o.topic, x.lesson, find(id)!.title, find(id)!.language || language)
            .then((block) => patchCourse(id, (c) => mapLesson(c, o.lessonId, (l) => {
              // A lesson ends with its summary and quiz: additions go before.
              const at = l.content.findIndex((y) => y.type === 'keypoints' || y.type === 'quiz');
              const content = [...l.content];
              content.splice(at > 0 && o.type !== 'quiz' ? at : content.length, 0, block);
              return { ...l, content, pending: false };
            })))
            .catch((e) => { good = false; console.warn('[add block]', e?.message || e); })
            .finally(() => patchSession(id, (s) => ({ busy: s.busy.filter((k) => k !== o.lessonId) }))));
        }
      }
    }
    // One lesson, one rewrite, even when several changes concern it.
    const merged = new Map<string, string | undefined>();
    jobs.forEach((j) => merged.set(j.lessonId, [merged.get(j.lessonId), j.instruction].filter(Boolean).join('\n') || undefined));
    if (merged.size) {
      await new Promise((r) => setTimeout(r, 30)); // let new lessons reach the page
      const n = await write(id, [...merged].map(([lessonId, instruction]) => ({ lessonId, instruction })));
      good = good && n === merged.size;
    }
    await Promise.all(later);
    return good;
  };

  const edit = async (message: string) => {
    if (!course) return;
    const id = course.id;
    const past = history(getSession(id));
    const before = course;
    say(id, { me: true, text: message });
    patchSession(id, { thinking: true });
    setTab('chat');
    try {
      const reply = await planEdit(course, message, past, detectLang(message, course.language || language));
      say(id, { text: reply.commentary || t(reply.ops.length ? 'ui.onIt' : 'ui.tellMore'), suggestions: reply.ops.length ? undefined : reply.suggestions });
      patchSession(id, { thinking: false });
      if (!reply.ops.length) return;
      const good = await apply(id, reply.ops);
      say(id, { text: t(good ? 'ui.changeDone' : 'ui.changePartly'), suggestions: reply.suggestions, undo: before, bad: !good });
    } catch (e: any) {
      console.warn('[edit]', e?.message || e);
      patchSession(id, { thinking: false });
      say(id, { text: failure(e), bad: true, retry: message });
    }
  };

  const submit = (message = text) => {
    const m = message.trim();
    if (!m || !session || session.thinking) return;
    setText('');
    if (course) edit(m); else ask(sid, m);
  };

  const halt = () => {
    if (!course || !session) return;
    stopBuild(course.id);
    if (flat(course).every((x) => x.lesson.pending)) {
      const { topic } = session;
      deleteCourse(course.id);
      keepText(topic);
      go('/');
      toast(t('ui.stoppedNothing'));
    }
  };

  const onMail = (plan: MailPlan) => {
    if (!course) return;
    if (plan.state === 'armed' && !session?.build) mailNow(course.id, plan, course);
    else patchSession(course.id, { mail: plan });
  };

  const publish = () => { change((c) => ({ ...c, published: true, author: c.author || currentUser?.name || '' })); setParty(true); };

  if (!session) return null;
  const x = session.build;
  const asking = !course;
  const total = x && course ? new Set([...x.done, ...x.failed, ...x.busy, ...flat(course).filter((l) => l.lesson.pending).map((l) => l.lesson.id)]).size : 0;
  const count = x ? x.done.length + x.failed.length : 0;
  const read = (lessonId?: string) => { if (!course) return; if (lessonId) patchCourse(course.id, (c) => ({ ...c, lastLessonId: lessonId })); go(`/learn/${course.id}`); };

  return (
    <div className={b('work wrap')} data-t={tab}>
      <div className={b('seg tabs')} role="group" aria-label={t('ui.view')}>
        <button aria-pressed={tab === 'chat'} onClick={() => setTab('chat')}>{t('ui.conversation')}</button>
        <button aria-pressed={tab === 'cours'} onClick={() => setTab('cours')}>{t('ui.theCourse')}</button>
      </div>

      <section className="bm-thread" ref={thread} aria-label={t('ui.conversation')} aria-live="polite">
        {session.source && <p className="bm-mine bm-fileline"><FileText size={18} />{session.source.name}</p>}
        {!session.msgs.length && !session.thinking && course && !x && (
          <>
            <div className="bm-said"><Mark size={34} /><p>{nb(t('ui.editHello', { title: course.title }))}</p></div>
            <div className="bm-sugg">{[1, 2, 3].map((n) => <button key={n} onClick={() => setText(t(`ui.next${n}`))}>{nb(t(`ui.next${n}`))}</button>)}</div>
          </>
        )}
        {session.msgs.map((m, i) => (m.me ? <p key={m.id} className="bm-mine">{m.text}</p> : (
          <React.Fragment key={m.id}>
            <div className="bm-said">
              <Mark size={34} />
              <div className="bm-body">
                <p className={m.bad ? 'bm-err' : ''}>{nb(m.text)}</p>
                {m.retry && i === session.msgs.length - 1 && <div><button className={b('btn soft')} onClick={() => submit(m.retry)}>{t('ui.retry')}</button></div>}
                {m.undo && i === session.msgs.length - 1 && <div><button className={b('btn soft')} onClick={() => { patchCourse(m.undo!.id, (c) => goBack(m.undo!, c)); patchSession(sid, (s) => ({ msgs: s.msgs.map((k) => (k.id === m.id ? { ...k, undo: undefined, text: t('ui.undone') } : k)) })); }}><Undo2 size={18} />{t('ui.undo')}</button></div>}
              </div>
            </div>
            {!!m.suggestions?.length && i === session.msgs.length - 1 && !session.thinking && (
              <div className="bm-sugg">{m.suggestions.map((s) => <button key={s} onClick={() => { setText(s); document.querySelector<HTMLTextAreaElement>('[data-composer=dock]')?.focus({ preventScroll: true }); }}>{nb(s)}</button>)}</div>
            )}
          </React.Fragment>
        )))}
        {session.thinking && <div className="bm-said"><Mark size={34} think />{session.draft?.text ? <div className="bm-body" aria-live="off"><p>{nb(session.draft.text)}</p></div> : <span className="bm-dots3" role="status" aria-label={t('ui.thinking')}><i /><i /><i /></span>}</div>}
        {session.mail && <MailCard plan={session.mail} ready={!x} onChange={onMail} />}
      </section>

      <section className="bm-stage" aria-label={t('ui.theCourse')}>
        {(asking || x) && <Live session={session} course={course} onRead={read} />}
        {course && !x && (
          <Editor
            course={course} lang={course.language || session.lang} busy={new Set(session.busy)} change={change}
            onWrite={async (ids) => { const n = await write(course.id, ids.map((lessonId) => ({ lessonId }))); if (n < ids.length) toast(t('ui.aiFailed')); }}
            onImprove={improve}
            onCover={() => redraw()} coverBusy={session.coverBusy} onPublish={publish}
          />
        )}
      </section>

      <DockSlot>
        {x ? (
          <div className={b('d-play solo')}>
            <div className="bm-mid"><span>{t('ui.lessonsWritten', { n: count, total })}</span><Bricks total={Math.max(1, total)} done={(i) => i < count} /></div>
            {x.done.length > 0 && <button className="bm-btn" onClick={() => read()}>{t('ui.readNow')}</button>}
            <button className={b(x.done.length > 0 ? 'btn soft' : 'btn')} onClick={halt}>{t('ui.stop')}</button>
          </div>
        ) : (
          <Composer
            place="dock" value={text} onChange={setText} onSubmit={() => submit()} auto={session.auto} busy={session.thinking}
            label={t('ui.message')} placeholder={t(course ? 'ui.askChange' : 'ui.yourAnswer')} sendLabel={t('ui.send')}
          />
        )}
      </DockSlot>

      {party && course && (
        <Party
          title={t('ui.published')} text={course.title} onClose={() => setParty(false)}
          actions={[{ label: t('ui.readCourse'), run: () => { setParty(false); go(`/learn/${course.id}`); } }, { label: t('ui.seeInExplore'), run: () => { setParty(false); go('/marketplace'); } }]}
        />
      )}
    </div>
  );
};

export default CreatePage;
