import React, { useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import { useCourseContext } from '../store/useCourseStore';
import { b, nb } from '../lib/b';
import { isEmail } from '../services/sendCourse';
import { Words } from '../components/brand/Words';
import { CourseCard, Seg } from '../components/shell/CourseCard';
import { Confirm, Sheet } from '../components/shell/Overlays';
import { useShell } from '../components/shell/ShellContext';

const WorkspacesPage: React.FC = () => {
  const { courses, workspaces, addWorkspace, deleteWorkspace, addMember, removeMember, patchCourse, currentUser, t } = useCourseContext();
  const { toast } = useShell();
  const [active, setActive] = useState('');
  const [sheet, setSheet] = useState<'' | 'new' | 'courses' | 'delete'>('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const space = workspaces.find((w) => w.id === active) || workspaces[0];
  const inside = courses.filter((c) => space && c.workspace === space.id);
  const people = space?.members.filter((m) => m.profile.id !== currentUser?.id && m.profile.email !== currentUser?.email) || [];

  return (
    <div className={b('pg wrap')}>
      <div className="bm-title">
        <h1><Words text={t('ui.spaces')} /></h1>
        <button className={b('btn soft')} onClick={() => setSheet('new')}><Plus size={20} />{t('ui.newSpace')}</button>
      </div>
      <p className="bm-lede">{nb(t('ui.spacesText'))}</p>
      {space && (
        <>
          {workspaces.length > 1 && <div style={{ marginTop: 28 }}><Seg label={t('ui.spaces')} value={space.id} onChange={setActive} items={workspaces.map((w) => [w.id, w.name])} /></div>}
          <section className="bm-sec">
            <header><h2>{nb(space.name)}</h2><button className="bm-sq" onClick={() => setSheet('delete')} aria-label={t('ui.deleteSpace', { name: space.name })}><Trash2 size={20} /></button></header>
            <div className="bm-grid">
              {inside.map((c) => <CourseCard key={c.id} course={c} owned />)}
            </div>
            {!inside.length && <p className="bm-dim">{t('ui.spaceEmpty')}</p>}
            <div style={{ marginTop: 20 }}><button className="bm-btn" disabled={!courses.length} onClick={() => setSheet('courses')}>{t('ui.chooseCourses')}</button></div>
          </section>
          <section className="bm-sec">
            <header><h2>{t('ui.contacts')}</h2></header>
            <p className="bm-dim" style={{ marginBottom: 18 }}>{t('ui.contactsText')}</p>
            <div className="bm-list">
              {people.map((m) => (
                <div className="bm-set" key={m.userId}>
                  <div><b>{m.profile.name}</b><small>{m.profile.email}</small></div>
                  <button className="bm-sq" onClick={() => { removeMember(space.id, m.userId); toast(t('ui.contactRemoved')); }} aria-label={t('ui.removeContact', { name: m.profile.name })}><X size={20} /></button>
                </div>
              ))}
              <form className="bm-set" onSubmit={(e) => { e.preventDefault(); if (isEmail(email)) { addMember(space.id, email); setEmail(''); } }}>
                <label className="bm-field" style={{ flex: 1 }}><span>{t('ui.addContact')}</span><input className="bm-inp" type="email" required value={email} placeholder={t('create.inviteEmailPlaceholder')} onChange={(e) => setEmail(e.target.value)} /></label>
                <button className="bm-btn" disabled={!isEmail(email)}>{t('ui.add')}</button>
              </form>
            </div>
          </section>
        </>
      )}
      <Sheet open={sheet === 'new'} onClose={() => setSheet('')} title={t('ui.newSpace')}>
        <form className="bm-form" onSubmit={(e) => { e.preventDefault(); if (name.trim()) { addWorkspace(name.trim(), 'private'); setName(''); setSheet(''); } }}>
          <label className="bm-field"><span>{t('ui.spaceName')}</span><input className="bm-inp" autoFocus required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} /></label>
          <div><button className="bm-btn">{t('ui.createSpace')}</button></div>
        </form>
      </Sheet>
      <Sheet open={sheet === 'courses'} onClose={() => setSheet('')} title={t('ui.chooseCourses')}>
        <div className="bm-list">
          {courses.map((c) => {
            const on = c.workspace === space?.id;
            return <div className="bm-set" key={c.id}><div><b>{nb(c.title)}</b></div><button className="bm-tog" role="switch" aria-checked={on} aria-label={c.title} onClick={() => patchCourse(c.id, (x) => ({ ...x, workspace: on ? undefined : space!.id }))} /></div>;
          })}
        </div>
      </Sheet>
      <Confirm open={sheet === 'delete'} onClose={() => setSheet('')} title={t('ui.deleteSpaceAsk')} text={t('ui.deleteSpaceText')} action={t('common.delete')} onConfirm={() => { if (space) deleteWorkspace(space.id); setActive(''); }} />
    </div>
  );
};

export default WorkspacesPage;
