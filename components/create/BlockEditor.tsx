import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Bold, Check, Copy, Download, Highlighter, ImagePlus, Italic, Loader2, Sparkles, Trash2, Upload } from 'lucide-react';
import { BlockType, ContentBlock, Course } from '../../types';
import { useCourseContext } from '../../store/useCourseStore';
import { b } from '../../lib/b';
import { blockText } from '../../lib/course';
import { readImageFile } from '../../lib/images';
import { renderMarkdown } from '../../lib/markdown';
import { downloadMedia, mediaFilename } from '../../services/download';
import { htmlToMarkdown } from '../../services/htmlToMarkdown';
import ArModelBlock from '../ArModelBlock';
import { BlockView, Grow } from '../lesson/Blocks';
import { useShell } from '../shell/ShellContext';
import { AiChoices } from './aiActions';
import BlockForm from './BlockForm';

// Tables, code and formulas do not survive a round trip through rich editing:
// those texts are edited as Markdown.
const needsSource = (s: string) => /```|^\s*\|.*\|/m.test(s) || /\$[^$\n]+\$|\\\(|\\\[/.test(s);

const RichText: React.FC<{ value: string; onChange: (v: string) => void }> = ({ value, onChange }) => {
  const { t } = useCourseContext();
  const ref = useRef<HTMLDivElement>(null);
  const known = useRef<string | null>(null);
  useEffect(() => {
    if (!ref.current || known.current === value) return;
    ref.current.innerHTML = renderMarkdown(value) || '<p><br></p>';
    if (known.current !== null && !document.querySelector('.reduce-motion') && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      ref.current.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 450, easing: 'cubic-bezier(.2,.8,.2,1)' });
    }
    known.current = value;
  }, [value]);
  const save = () => {
    const md = htmlToMarkdown(ref.current?.innerHTML || '').trim();
    if (md !== (known.current || '').trim()) { known.current = md; onChange(md); }
  };
  const exec = (cmd: string) => { ref.current?.focus(); document.execCommand(cmd); save(); };
  const mark = () => {
    const sel = window.getSelection();
    if (!sel?.rangeCount || sel.isCollapsed || !ref.current?.contains(sel.anchorNode)) return;
    const range = sel.getRangeAt(0);
    const el = document.createElement('mark');
    el.append(range.extractContents());
    range.insertNode(el);
    save();
  };
  const keep = (e: React.MouseEvent) => e.preventDefault();
  return (
    <>
      <div className="bm-tools bm-format">
        <button className="bm-sq" onMouseDown={keep} onClick={() => exec('bold')} aria-label={t('create.toolbar.actions.bold')}><Bold size={20} /></button>
        <button className="bm-sq" onMouseDown={keep} onClick={() => exec('italic')} aria-label={t('create.toolbar.actions.italic')}><Italic size={20} /></button>
        <button className="bm-sq" onMouseDown={keep} onClick={mark} aria-label={t('create.toolbar.actions.highlight')}><Highlighter size={20} /></button>
      </div>
      <div ref={ref} className="bm-md bm-edit-md" contentEditable suppressContentEditableWarning role="textbox" aria-multiline="true" aria-label={t('ui.type.text')} onBlur={save} />
    </>
  );
};

const youtubeEmbed = (url: string): string => {
  const id = /(?:youtu\.be\/|v=|embed\/|shorts\/)([\w-]{11})/.exec(url)?.[1];
  return id ? `https://www.youtube-nocookie.com/embed/${id}` : url;
};

// A selected passage: only it is rewritten, the rest of the block is untouched.
export interface Passage { text: string; put: (md: string) => boolean }

interface Props {
  block: ContentBlock; course: Course; open: boolean; busy: boolean; fresh?: boolean; first: boolean; last: boolean;
  onOpen: () => void; onClose: () => void;
  onChange: (f: (b: ContentBlock) => ContentBlock, undoText?: string) => void;
  onRefine: (instruction: string, passage?: Passage) => void;
  onMake: (type: BlockType, topic: string) => void;
  onMove: (by: number) => void; onDuplicate: () => void; onDelete: () => void;
}

const BlockEditor: React.FC<Props> = ({ block, course, open, busy, fresh, first, last, onOpen, onClose, onChange, onRefine, onMake, onMove, onDuplicate, onDelete }) => {
  const { t } = useCourseContext();
  const { toast } = useShell();
  const [ask, setAsk] = useState('');
  const [picked, setPicked] = useState('');
  const file = useRef<HTMLInputElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const source = useMemo(() => block.type === 'text' && needsSource(String(block.value || '')), [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const set = (value: any) => onChange((x) => ({ ...x, value }));
  const typeName = t(`ui.type.${block.type}`);
  const smart = !['ar', 'video', 'widget', 'audio', 'overview'].includes(block.type);

  // Remembers what is selected in the text, even once a button is pressed.
  const range = useRef<Range | null>(null);
  useEffect(() => {
    if (!open || block.type !== 'text') { setPicked(''); return; }
    const look = () => {
      const sel = window.getSelection();
      const zone = box.current?.querySelector('.bm-edit-md');
      if (!sel || !zone || !sel.rangeCount || !zone.contains(sel.anchorNode) || !zone.contains(sel.focusNode)) return;
      range.current = sel.isCollapsed ? null : sel.getRangeAt(0).cloneRange();
      setPicked(sel.isCollapsed ? '' : sel.toString().trim());
    };
    document.addEventListener('selectionchange', look);
    return () => document.removeEventListener('selectionchange', look);
  }, [open, block.type]);
  useEffect(() => { if (range.current && !box.current?.contains(range.current.commonAncestorContainer)) { range.current = null; setPicked(''); } }, [block.value]);
  const passage = (): Passage | undefined => {
    const r = range.current;
    const zone = box.current?.querySelector<HTMLElement>('.bm-edit-md');
    if (!picked || !r || !zone) return undefined;
    return {
      text: picked,
      put: (md) => {
        if (!zone.isConnected || !zone.contains(r.commonAncestorContainer)) return false;
        const t0 = document.createElement('template');
        t0.innerHTML = renderMarkdown(md);
        // A rewritten phrase goes back inside its paragraph.
        const only = t0.content.children.length === 1 && t0.content.firstElementChild?.tagName === 'P' ? t0.content.firstElementChild : null;
        r.deleteContents();
        const frag = document.createDocumentFragment();
        frag.append(...(only ? only : t0.content).childNodes);
        r.insertNode(frag);
        range.current = null;
        setPicked('');
        zone.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
        return true;
      },
    };
  };

  if (!open) {
    return (
      <div className={b(`eb ${busy ? 'busy' : ''}`)} data-block={block.id} aria-busy={busy}>
        <button className="bm-tap" onClick={onOpen} aria-label={t('ui.editBlock', { type: typeName })}>{smart && <span className="bm-aihint"><Sparkles size={16} />{t('ui.aiShort')}</span>}</button>
        <div inert><BlockView block={block} course={course} fresh={fresh} /></div>
        {!block.value && ['text', 'image', 'video', 'ar'].includes(block.type) && <p className="bm-dim bm-hint">{t('ui.emptyBlock', { type: typeName })}</p>}
      </div>
    );
  }

  const refine = (x: string) => {
    const p = passage();
    if (!p) (document.activeElement as HTMLElement)?.blur();
    setTimeout(() => onRefine(x, p));
  };
  const about = () => picked || (block.type === 'image' ? block.caption || block.prompt || '' : blockText(block)).slice(0, 1200);
  const pickFile = async (f?: File) => {
    if (!f) return;
    try { const url = await readImageFile(f); onChange((x) => ({ ...x, value: url }), t('ui.imageImported')); } catch { toast(t('ui.notImage')); }
  };

  return (
    <div className={b(`eb on ${busy ? 'busy' : ''}`)} data-block={block.id} ref={box} aria-busy={busy}>
      {smart && (
        <div className={b(block.type === 'image' ? 'ai' : 'ai all')}>
          {block.type === 'image'
            ? <>
                <button onClick={() => refine('')} disabled={!(block.prompt || block.caption)}><ImagePlus size={18} />{block.value ? t('ui.redoImage') : t('common.generate')}</button>
                <button onClick={() => file.current?.click()}><Upload size={18} />{t('ui.import')}</button>
                {typeof block.value === 'string' && /^(data|https?):/.test(block.value) && <button onClick={() => downloadMedia(block.value, mediaFilename(block.caption || course.title, 'png'))} aria-label={t('create.downloadImage')}><Download size={18} /></button>}
                <input ref={file} type="file" accept="image/*" hidden onChange={(e) => { pickFile(e.target.files?.[0]); e.target.value = ''; }} />
              </>
            : <>
                <p>{picked ? t('ui.onPassage', { text: picked.length > 46 ? `${picked.slice(0, 45)}…` : picked }) : t('ui.onBlock')}</p>
                <AiChoices busy={busy} onAsk={(a) => refine(a.instruction)} onMake={block.type === 'text' ? (k) => onMake(k, about()) : undefined} />
              </>}
        </div>
      )}
      {block.type === 'text' && (source ? <Grow value={String(block.value || '')} onChange={set} label={typeName} className="bm-mono" /> : <RichText value={String(block.value || '')} onChange={set} />)}
      {block.type === 'image' && (
        <div className="bm-form">
          <BlockView block={{ ...block, caption: '' }} course={course} />
          <label className="bm-field"><span>{t('ui.imageDescription')}</span><Grow value={block.prompt || ''} placeholder={t('create.describeImagePlaceholder')} onChange={(v) => onChange((x) => ({ ...x, prompt: v }))} /></label>
          <label className="bm-field"><span>{t('ui.f.caption')}</span><Grow value={block.caption || ''} onChange={(v) => onChange((x) => ({ ...x, caption: v }))} /></label>
        </div>
      )}
      {block.type === 'video' && (
        <div className="bm-form">
          <BlockView block={block} course={course} />
          <label className="bm-field"><span>{t('ui.videoLink')}</span><Grow value={typeof block.value === 'string' ? block.value : ''} placeholder="https://www.youtube.com/watch?v=…" onChange={(v) => set(youtubeEmbed(v.trim()))} /></label>
        </div>
      )}
      {block.type === 'ar' && <ArModelBlock value={block.value} onUpload={set} isEditable />}
      {['widget', 'audio'].includes(block.type) && <BlockView block={block} course={course} />}
      {!['text', 'image', 'video', 'ar', 'widget', 'audio'].includes(block.type) && <BlockForm type={block.type} value={block.value} onChange={set} />}

      {smart && block.type !== 'image' && (
        <form className="bm-line" onSubmit={(e) => { e.preventDefault(); if (ask.trim()) { refine(ask.trim()); setAsk(''); } }}>
          <Grow value={ask} onChange={setAsk} label={t('create.customInstruction')} placeholder={t('ui.askBlock')} onEnter={() => { if (ask.trim()) { refine(ask.trim()); setAsk(''); } }} />
          <button className="bm-sq" aria-label={t('common.confirm')} disabled={!ask.trim()}><Sparkles size={20} /></button>
        </form>
      )}
      <div className="bm-tools">
        <button className="bm-sq" disabled={first} onClick={() => onMove(-1)} aria-label={t('ui.moveUp')}><ArrowUp size={20} /></button>
        <button className="bm-sq" disabled={last} onClick={() => onMove(1)} aria-label={t('ui.moveDown')}><ArrowDown size={20} /></button>
        <button className="bm-sq" onClick={onDuplicate} aria-label={t('ui.duplicate')}><Copy size={20} /></button>
        <button className="bm-sq" onClick={onDelete} aria-label={t('common.delete')}><Trash2 size={20} /></button>
        <button className={b('btn soft end')} onClick={onClose}>{busy ? <Loader2 size={20} className="bm-spin" /> : <Check size={20} />}{t('ui.ok')}</button>
      </div>
    </div>
  );
};

export default BlockEditor;
