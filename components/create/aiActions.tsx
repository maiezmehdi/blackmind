import React, { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import {
  AlignLeft, ArrowUp, Award, Baby, BarChart3, BookOpen, Briefcase, Building2, ChevronDown, Columns2, Eye, Feather, FileText, Flame, GraduationCap, HelpCircle,
  Image as ImageIcon, Languages, Laugh, Layers, Lightbulb, Link2, ListChecks, ListOrdered, LucideIcon, Maximize2, Megaphone, MessageCircle, Milestone, Minimize2,
  PenLine, Play, Plus, Quote, Shapes, Smile, SpellCheck, TriangleAlert, WandSparkles, X, XCircle,
} from 'lucide-react';
import { BlockType, Course } from '../../types';
import { useCourseContext } from '../../store/useCourseStore';
import { b, nb } from '../../lib/b';
import { flat } from '../../lib/course';
import { Grow } from '../lesson/Blocks';
import { Sheet } from '../shell/Overlays';

export const REFINE: Record<string, string> = {
  clarity: 'Make it clearer: one idea per sentence, explicit links between ideas.',
  grammar: 'Fix spelling, grammar and style without changing the meaning.',
  simplify: 'Rewrite more simply: shorter sentences, everyday words, same ideas.',
  shorten: 'Shorten to about half, keeping the essential.',
  summarize: 'Summarise in a few sentences that keep only the essential ideas.',
  expand: 'Develop this passage: add explanation, detail and context, about twice as long.',
  examples: 'Keep the text and add one concrete, detailed example.',
  practical: 'Keep the text and add a practical case: a real situation, what to do, and what it changes.',
  analogies: 'Keep the text and add a telling analogy.',
  counterexamples: 'Keep the text and add a counter-example that shows the limit of the idea.',
  mistakes: 'Keep the text and add the most common mistakes on this point and how to avoid them.',
  reflection: 'Keep the text and add two or three open questions that make the learner think.',
  storytelling: 'Tell it as a short story that carries the same ideas.',
  engaging: 'Make it more lively and engaging, speaking directly to the learner.',
  friendly: 'Use a warmer, friendlier tone.',
  professional: 'Use a professional, businesslike tone.',
  academic: 'Use an academic tone.',
  persuasive: 'Make it more persuasive, with honest arguments.',
  humor: 'Add a light touch of humour, without losing accuracy.',
  kids: 'Rewrite for children of 8 to 12: simple words, familiar comparisons, short sentences.',
  expert: 'Raise the level for an expert reader: precise vocabulary, nuance, limits.',
};
// Five menus, each a short list: what it does to the text, not thirty buttons at once.
const MENUS: { id: string; icon: LucideIcon; parts: [string, string[]][] }[] = [
  { id: 'improve', icon: WandSparkles, parts: [['', ['clarity', 'grammar', 'simplify', 'shorten', 'summarize', 'expand']]] },
  { id: 'enrich', icon: Plus, parts: [['', ['examples', 'practical', 'analogies', 'counterexamples', 'mistakes', 'reflection', 'storytelling', 'engaging']]] },
  { id: 'tone', icon: MessageCircle, parts: [['', ['friendly', 'professional', 'academic', 'persuasive', 'humor']], ['level', ['kids', 'expert']]] },
];
const ICONS: Record<string, LucideIcon> = {
  clarity: Eye, grammar: SpellCheck, simplify: Feather, shorten: Minimize2, summarize: AlignLeft, expand: Maximize2,
  examples: Quote, practical: Briefcase, analogies: Link2, counterexamples: XCircle, mistakes: TriangleAlert, reflection: HelpCircle, storytelling: BookOpen, engaging: Flame,
  friendly: Smile, professional: Building2, academic: GraduationCap, persuasive: Megaphone, humor: Laugh, kids: Baby, expert: Award,
  image: ImageIcon, video: Play, quiz: HelpCircle, exercise: PenLine, keypoints: ListChecks, steps: ListOrdered, insight: Lightbulb, compare: Columns2, timeline: Milestone, chart: BarChart3, cards: Layers, text: FileText,
};
const FROM: BlockType[] = ['image', 'video', 'quiz', 'exercise', 'keypoints', 'steps', 'insight', 'compare', 'timeline', 'chart', 'cards'];
const LANGS: [string, string, string][] = [
  ['Français', 'French (France)', 'fr'], ['Français (Canada)', 'French (Canada)', 'fr'], ['English (US)', 'English (US)', 'en'], ['English (UK)', 'English (UK)', 'en'],
  ['Español', 'Spanish (Spain)', 'es'], ['Español (México)', 'Spanish (Mexico)', 'es'], ['Português', 'Portuguese (Portugal)', 'pt'], ['Português (Brasil)', 'Portuguese (Brazil)', 'pt'],
  ['Deutsch', 'German', 'de'], ['Italiano', 'Italian', 'it'], ['Nederlands', 'Dutch', 'nl'], ['Русский', 'Russian', 'ru'], ['العربية', 'Arabic', 'ar'], ['中文', 'Simplified Chinese', 'zh'], ['日本語', 'Japanese', 'ja'],
];
// Words people use for an option, besides its name. Both languages at once.
const ALSO: Record<string, string> = {
  clarity: 'clarifier clarify comprendre', grammar: 'orthographe fautes corriger corrige spelling fix correct', simplify: 'simple facile easier', shorten: 'court courte concis shorter',
  summarize: 'resume resumer synthese summary', expand: 'long longue detail detailler longer', examples: 'exemple example', practical: 'pratique situation', analogies: 'analogie metaphore image comme analogy metaphor',
  counterexamples: 'contre limite', mistakes: 'erreur piege mistake', reflection: 'question reflechir think', storytelling: 'histoire raconte story', engaging: 'vivant lively', friendly: 'chaleureux sympa warm',
  professional: 'pro business entreprise', academic: 'universitaire formel formal', persuasive: 'convaincre convaincant convince', humor: 'drole blague funny fun humour', kids: 'enfant enfants debutant child kid', expert: 'avance advanced',
  image: 'photo illustration picture', video: 'youtube', quiz: 'qcm test', exercise: 'exercice entrainement practice', keypoints: 'retenir essentiel recap', steps: 'etape methode step', insight: 'astuce encadre tip box', compare: 'comparer tableau versus',
  timeline: 'chronologie dates', chart: 'chiffres statistiques', cards: 'carte flashcards memoriser', fr: 'francais french', en: 'anglais english', es: 'espagnol spanish', pt: 'portugais portuguese', de: 'allemand german', it: 'italien italian', nl: 'neerlandais dutch',
  ru: 'russe russian', ar: 'arabe arabic', zh: 'chinois chinese', ja: 'japonais japanese',
};
const bare = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const EMPTY = new Set(['pour', 'avec', 'plus', 'dans', 'cette', 'faire', 'texte', 'the', 'for', 'with', 'this', 'make', 'create', 'text', 'more']);
const keep = (e: React.MouseEvent) => e.preventDefault();

export interface AiAsk { label: string; instruction: string; lang?: string }

// The same bar wherever the AI can rewrite: a passage, a block, a lesson, the
// course. A request in one's own words first, then the menus. In a window
// (`flat`) the list is part of the page; over a text it opens on top of it.
export const AiBar: React.FC<{ busy?: boolean; flat?: boolean; about?: { text: string; clear: () => void }; onAsk: (a: AiAsk) => void; onMake?: (type: BlockType) => void }> = ({ busy, flat: inPage, about, onAsk, onMake }) => {
  const { t } = useCourseContext();
  const [open, setOpen] = useState(inPage ? 'improve' : '');
  const [text, setText] = useState('');
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const close = () => { if (!inPage) setOpen(''); };

  useEffect(() => {
    if (inPage || !open) return;
    const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(''); };
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      setOpen('');
      box.current?.querySelector<HTMLElement>('[aria-expanded=true]')?.focus();
    };
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', key, true);
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', key, true); };
  }, [open, inPage]);
  // The list opens under its own button, kept inside the bar and on screen.
  useLayoutEffect(() => {
    const el = list.current;
    const from = box.current?.querySelector<HTMLElement>('[aria-expanded=true]');
    if (inPage || !el || !box.current) return;
    el.style.left = `${Math.max(0, Math.min(from?.offsetLeft || 0, box.current.clientWidth - el.offsetWidth))}px`;
    el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [open, inPage]);

  const free = () => { const x = text.trim(); if (!x || busy) return; setText(''); close(); onAsk({ label: x, instruction: x }); };
  const item = (key: string, label: string, run: () => void, Icon?: LucideIcon, lang?: string) => (
    <button type="button" key={key} lang={lang} disabled={busy} onMouseDown={keep} onClick={() => { setText(''); close(); run(); }}>{Icon && <Icon size={19} strokeWidth={1.8} />}<span>{label}</span></button>
  );
  const act = (k: string) => item(k, t(`ui.act.${k}`), () => onAsk({ label: t(`ui.act.${k}`), instruction: REFINE[k] }), ICONS[k]);
  const word = ([name, en, lang]: typeof LANGS[number], Icon?: LucideIcon) => item(en, name, () => onAsk({ label: `${t('create.toolbar.actions.translate')} : ${name}`, instruction: `Translate everything into ${en}. Natural, idiomatic, nothing left untranslated.`, lang }), Icon, lang);
  const making = (k: BlockType) => item(`make-${k}`, t(`ui.type.${k}`), () => onMake?.(k), ICONS[k]);

  // While a request is being typed, the options that do just that are offered.
  const words = bare(text).split(/[^\p{L}]+/u).filter((w) => w.length > 2 && !EMPTY.has(w));
  const whole = bare(text.trim());
  const fits = (label: string, key: string) => {
    const names = `${bare(label)} ${ALSO[key] || ''}`.split(/[\s-]+/);
    return (whole.length > 1 && bare(label).startsWith(whole)) || words.some((w) => names.some((n) => n.startsWith(w) || (n.length > 4 && w.startsWith(n))));
  };
  const found = !whole ? [] : [
    ...(onMake ? FROM.filter((k) => fits(t(`ui.type.${k}`), k)).map((k) => ({ g: 'make', el: making(k) })) : []),
    ...MENUS.flatMap((m) => m.parts.flatMap(([, keys]) => keys.filter((k) => fits(t(`ui.act.${k}`), k)).map((k) => ({ g: m.id, el: act(k) })))),
    ...LANGS.filter((l) => fits(l[0], l[2])).map((l) => ({ g: 'translate', el: word(l, Languages) })),
  ].slice(0, 5);
  const show = found.length ? 'found' : open;
  const tabs = [...MENUS.map(({ id: k, icon }) => [k, icon] as const), ['translate', Languages] as const, ...(onMake ? [['make', Shapes] as const] : [])];
  const menu = MENUS.find((m) => m.id === open);
  return (
    <div className={b(`aibar ${inPage ? 'flat' : ''}`)} ref={box}>
      {about && <div className="bm-ainote"><span>{t('ui.onPassage', { text: about.text.length > 60 ? `${about.text.slice(0, 59)}…` : about.text })}</span><button type="button" onMouseDown={keep} onClick={about.clear} aria-label={t('ui.wholeBlock')}><i>{t('ui.wholeBlock')}</i><X size={16} strokeWidth={2.2} /></button></div>}
      <form onSubmit={(e) => { e.preventDefault(); free(); }}>
        <Grow value={text} onChange={setText} label={t('create.customInstruction')} placeholder={t('ui.askBlock')} onEnter={free} />
        <button className="bm-go" aria-label={t('ui.send')} disabled={busy || !text.trim()}><ArrowUp size={20} strokeWidth={2.4} /></button>
      </form>
      <div className="bm-aitabs">
        {tabs.map(([k, Icon]) => (
          <button type="button" key={k} aria-expanded={show === k} aria-controls={show === k ? id : undefined} disabled={busy} onMouseDown={keep} onClick={(e) => {
              if (e.detail) (document.activeElement as HTMLElement)?.closest('.bm-aitabs button') && (document.activeElement as HTMLElement).blur();
              setText('');
              setOpen(open === k && !inPage ? '' : k);
            }}>
            <Icon className="bm-tabi" size={20} strokeWidth={1.8} />{t(`ui.group.${k}`)}{!inPage && <ChevronDown className="bm-chev" size={16} strokeWidth={2.4} />}
          </button>
        ))}
      </div>
      {show && (
        <div className={b(`ailist ${show === 'translate' ? 'words' : show === 'found' ? 'hits' : show === 'make' ? 'short' : ''}`)} id={id} ref={list} role="group" aria-label={t(show === 'found' ? 'ui.aiShort' : `ui.group.${show}`)} key={show}>
          {show === 'found' && found.map(({ g, el }) => <div className="bm-aifound" key={el.key}>{el}<small>{t(`ui.group.${g}`)}</small></div>)}
          {show !== 'found' && menu?.parts.map(([title, keys]) => (
            <React.Fragment key={title}>
              {title && <p>{t(`ui.group.${title}`)}</p>}
              {keys.map(act)}
            </React.Fragment>
          ))}
          {show === 'translate' && LANGS.map((l) => word(l))}
          {show === 'make' && FROM.map(making)}
        </div>
      )}
    </div>
  );
};

// Rewrites a whole lesson, or every lesson of the course.
export const AiSheet: React.FC<{ course: Course; start: string; onClose: () => void; onRun: (lessonId: string, ask: AiAsk) => void }> = ({ course, start, onClose, onRun }) => {
  const { t } = useCourseContext();
  const [scope, setScope] = useState(start);
  const run = (a: AiAsk) => { onClose(); onRun(scope, a); };
  return (
    <Sheet open onClose={onClose} title={t('ui.aiTitle')} className="bm-aisheet">
      <label className="bm-field"><span>{t('ui.aiWhere')}</span>
        <select className="bm-inp" value={scope} onChange={(e) => setScope(e.target.value)}>
          <option value="">{t('ui.wholeCourse')}</option>
          {flat(course).filter((x) => !x.lesson.pending).map(({ lesson }) => <option key={lesson.id} value={lesson.id}>{nb(lesson.title)}</option>)}
        </select>
      </label>
      <AiBar flat onAsk={run} />
    </Sheet>
  );
};
