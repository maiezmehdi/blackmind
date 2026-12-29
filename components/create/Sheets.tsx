import React, { useState } from 'react';
import { AlignLeft, BarChart3, Box, Check, Columns2, FileText, HelpCircle, Image as ImageIcon, Layers, Lightbulb, ListChecks, ListOrdered, Loader2, Milestone, PenLine, Play } from 'lucide-react';
import { BlockType, Course } from '../../types';
import { useCourseContext } from '../../store/useCourseStore';
import { b, nb } from '../../lib/b';
import { getAccessToken, isGoogleConfigured } from '../../services/googleAuth';
import { isEmail, sendCourse } from '../../services/sendCourse';
import { Grow } from '../lesson/Blocks';
import { Sheet } from '../shell/Overlays';
import { useShell } from '../shell/ShellContext';

type S = { open: boolean; onClose: () => void; course: Course };

export const useContacts = () => {
  const { currentUser, workspaces } = useCourseContext();
  const seen = new Set<string>();
  return [currentUser, ...workspaces.flatMap((w) => w.members.map((m) => m.profile))]
    .filter((p) => p?.email && !seen.has(p.email) && seen.add(p.email)) as { id: string; name: string; email: string }[];
};

const why = (e: any, t: (k: string, v?: any) => string) =>
  t('create.autoSendError', { reason: e?.message === 'not_configured' ? t('ui.mailNotReady') : /own email address|testing emails/i.test(e?.message || '') ? t('ui.mailTestOnly') : e?.message || '' });

export const EmailSheet: React.FC<S> = ({ open, onClose, course }) => {
  const { t } = useCourseContext();
  const { toast } = useShell();
  const contacts = useContacts();
  const [to, setTo] = useState(contacts[0]?.email || '');
  const [note, setNote] = useState(t('create.autoDefaultNote'));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const send = async () => {
    setBusy(true); setError('');
    try { await sendCourse(course, to, note, t); toast(t('create.emailSentSuccess')); onClose(); } catch (e) { setError(why(e, t)); }
    setBusy(false);
  };
  return (
    <Sheet open={open} onClose={onClose} title={t('create.emailTitle')}>
      <p className="bm-dim">{t('create.emailDesc')}</p>
      <Recipient to={to} setTo={setTo} />
      <label className="bm-field"><span>{t('create.emailNoteLabel')}</span><Grow value={note} onChange={setNote} /></label>
      {error && <p className="bm-err" role="alert">{error}</p>}
      <div><button className="bm-btn" disabled={busy || !isEmail(to)} onClick={send}>{busy && <Loader2 size={20} className="bm-spin" />}{t(busy ? 'create.autoSending' : 'create.emailSendBtn')}</button></div>
    </Sheet>
  );
};

const Recipient: React.FC<{ to: string; setTo: (v: string) => void }> = ({ to, setTo }) => {
  const { t } = useCourseContext();
  const others = useContacts().filter((c) => c.email !== to);
  return (
    <>
      <label className="bm-field"><span>{t('create.emailToLabel')}</span><input className="bm-inp" type="email" value={to} placeholder={t('create.inviteEmailPlaceholder')} onChange={(e) => setTo(e.target.value)} /></label>
      {others.length > 0 && <div className="bm-add">{others.slice(0, 4).map((c) => <button type="button" key={c.id} onClick={() => setTo(c.email)}>{c.name}</button>)}</div>}
    </>
  );
};

// In automated mode the e-mail is agreed on while the course is being written.
export type MailPlan = { state: 'ask' | 'armed' | 'sending' | 'sent' | 'failed' | 'no'; to: string; note: string; error?: string };
export const MailCard: React.FC<{ plan: MailPlan; ready: boolean; onChange: (p: MailPlan) => void }> = ({ plan, ready, onChange }) => {
  const { t } = useCourseContext();
  if (plan.state === 'no') return <p className={b('note auto')}>{t('create.autoEmailDeclined')}</p>;
  if (plan.state === 'sent') return <p className={b('note auto')}><b>{t('create.emailSentSuccess')}</b> {plan.to}</p>;
  if (plan.state === 'armed' || plan.state === 'sending') {
    return (
      <div className={b('note auto')} role="status">
        <p>{t(plan.state === 'sending' ? 'create.autoSending' : 'ui.mailArmed', { to: plan.to })}</p>
        {plan.state === 'armed' && <div><button className={b('btn soft')} onClick={() => onChange({ ...plan, state: 'ask' })}>{t('ui.change')}</button></div>}
      </div>
    );
  }
  return (
    <form className={b('note auto')} onSubmit={(e) => { e.preventDefault(); onChange({ ...plan, state: 'armed', error: undefined }); }}>
      <p>{t(ready ? 'create.autoAskEmail' : 'create.autoWizardEmailAsk')}</p>
      <Recipient to={plan.to} setTo={(to) => onChange({ ...plan, to })} />
      <label className="bm-field"><span>{t('create.emailNoteLabel')}</span><Grow value={plan.note} onChange={(note) => onChange({ ...plan, note })} /></label>
      {plan.error && <p className="bm-err" role="alert">{plan.error}</p>}
      <div className="bm-row">
        <button className={b('btn amber')} disabled={!isEmail(plan.to)}>{t(ready ? 'create.emailSendBtn' : 'ui.sendWhenReady')}</button>
        <button type="button" className={b('btn soft')} onClick={() => onChange({ ...plan, state: 'no' })}>{t('create.autoEmailNo')}</button>
      </div>
    </form>
  );
};
export const mailError = why;

export const ExportSheet: React.FC<S> = ({ open, onClose, course }) => {
  const { t } = useCourseContext();
  const { toast } = useShell();
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const run = async (kind: 'pdf' | 'docx' | 'gdoc') => {
    setBusy(kind); setError('');
    try {
      const x = await import('../../services/exportService');
      if (kind === 'pdf') await x.exportCoursePdf(course);
      else if (kind === 'docx') await x.exportCourseDocx(course);
      else {
        const token = await getAccessToken();
        const { uploadCourseAsGoogleDoc } = await import('../../services/googleDrive');
        const { webViewLink } = await uploadCourseAsGoogleDoc(course, token);
        window.open(webViewLink, '_blank', 'noopener');
      }
      toast(t(kind === 'gdoc' ? 'create.openedInDocsTitle' : 'create.downloadedTitle'));
      onClose();
    } catch (e: any) {
      console.warn('[export]', e?.message || e);
      setError(t(kind === 'gdoc' ? 'create.googleExportError' : e?.message === 'pdf_script' ? 'ui.pdfScript' : 'ui.exportFailed'));
    }
    setBusy('');
  };
  const rows: ['pdf' | 'docx' | 'gdoc', string, string][] = [['pdf', 'PDF', t('ui.pdfDesc')], ['docx', 'Word', t('ui.docxDesc')]];
  if (isGoogleConfigured()) rows.push(['gdoc', 'Google Docs', t('ui.gdocDesc')]);
  return (
    <Sheet open={open} onClose={onClose} title={t('ui.export')}>
      <div className="bm-list">
        {rows.map(([k, name, desc]) => (
          <button key={k} className={b('set tap2')} disabled={!!busy} onClick={() => run(k)}>
            <div><b>{name}</b><small>{desc}</small></div>{busy === k ? <Loader2 size={22} className="bm-spin" /> : <FileText size={22} strokeWidth={1.8} />}
          </button>
        ))}
      </div>
      {error && <p className="bm-err" role="alert">{error}</p>}
    </Sheet>
  );
};

export const WorkspaceSheet: React.FC<S> = ({ open, onClose, course }) => {
  const { workspaces, patchCourse, t } = useCourseContext();
  const { go } = useShell();
  return (
    <Sheet open={open} onClose={onClose} title={t('create.menuShare')}>
      <p className="bm-dim">{t('ui.workspaceDesc')}</p>
      <div className="bm-list">
        {workspaces.map((w) => {
          const on = course.workspace === w.id;
          return <button key={w.id} className={b('set tap2')} aria-pressed={on} onClick={() => patchCourse(course.id, (c) => ({ ...c, workspace: on ? undefined : w.id }))}><div><b>{w.name}</b></div>{on && <Check size={22} />}</button>;
        })}
      </div>
      {!workspaces.length && <p>{t('create.noWorkspaces')}</p>}
      <div><button className={b('btn soft')} onClick={() => { onClose(); go('/workspaces'); }}>{t('ui.manageWorkspaces')}</button></div>
    </Sheet>
  );
};

export const SellSheet: React.FC<S> = ({ open, onClose, course }) => {
  const { sellCourse, patchCourse, t } = useCourseContext();
  const { toast } = useShell();
  const [price, setPrice] = useState(() => (course.price || '').replace(/[^\d.,]/g, '') || '19');
  return (
    <Sheet open={open} onClose={onClose} title={t('ui.sell')}>
      <p className="bm-dim">{t('ui.sellDesc')}</p>
      <form className="bm-form" onSubmit={(e) => { e.preventDefault(); sellCourse(course.id, `${price} €`); toast(t('ui.priceSet')); onClose(); }}>
        <label className="bm-field"><span>{t('ui.price')}</span><input className="bm-inp" inputMode="decimal" pattern="\d+([.,]\d{1,2})?" required value={price} onChange={(e) => setPrice(e.target.value)} /></label>
        <div className="bm-row">
          <button className="bm-btn">{t('ui.showInExplore')}</button>
          {course.price && <button type="button" className={b('btn soft')} onClick={() => { patchCourse(course.id, (c) => ({ ...c, price: undefined, isMarketplace: false })); onClose(); }}>{t('ui.makeFree')}</button>}
        </div>
      </form>
    </Sheet>
  );
};

const TYPES: [BlockType, React.ElementType][] = [
  ['text', AlignLeft], ['image', ImageIcon], ['video', Play], ['quiz', HelpCircle], ['exercise', PenLine], ['insight', Lightbulb], ['steps', ListOrdered],
  ['compare', Columns2], ['timeline', Milestone], ['chart', BarChart3], ['cards', Layers], ['keypoints', ListChecks], ['ar', Box],
];
export const AddSheet: React.FC<{ open: boolean; onClose: () => void; lessonTitle: string; onAdd: (type: BlockType, topic: string | null) => void }> = ({ open, onClose, lessonTitle, onAdd }) => {
  const { t } = useCourseContext();
  const [type, setType] = useState<BlockType | null>(null);
  const [topic, setTopic] = useState('');
  const close = () => { setType(null); setTopic(''); onClose(); };
  const done = (x: string | null) => { onAdd(type!, x); close(); };
  return (
    <Sheet open={open} onClose={close} title={type ? t(`ui.type.${type}`) : t('ui.addTo', { title: lessonTitle })}>
      {!type
        ? <div className="bm-types">{TYPES.map(([k, Icon]) => <button key={k} onClick={() => (k === 'ar' ? (onAdd('ar', null), close()) : setType(k))}><Icon size={24} strokeWidth={1.8} />{t(`ui.type.${k}`)}</button>)}</div>
        : (
          <form className="bm-form" onSubmit={(e) => { e.preventDefault(); done(topic.trim() || lessonTitle); }}>
            <label className="bm-field"><span>{t(type === 'image' ? 'ui.imageDescription' : 'ui.aboutWhat')}</span><Grow value={topic} onChange={setTopic} placeholder={nb(lessonTitle)} autoFocus /></label>
            <div className="bm-row"><button className="bm-btn">{t('ui.letBlackmind')}</button><button type="button" className={b('btn soft')} onClick={() => done(null)}>{t('ui.writeMyself')}</button></div>
          </form>
        )}
    </Sheet>
  );
};
