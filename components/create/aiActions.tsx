import React, { useState } from 'react';
import { Languages, Sparkles } from 'lucide-react';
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
// Every action stays in sight, sorted by what the author is after.
const GROUPS: [string, string[]][] = [
  ['improve', ['clarity', 'grammar', 'simplify', 'shorten', 'summarize', 'expand']],
  ['enrich', ['examples', 'practical', 'analogies', 'counterexamples', 'mistakes', 'reflection', 'storytelling', 'engaging']],
  ['tone', ['friendly', 'professional', 'academic', 'persuasive', 'humor']],
  ['level', ['kids', 'expert']],
];
const FROM: BlockType[] = ['image', 'video', 'quiz', 'exercise', 'keypoints', 'steps', 'insight', 'compare', 'timeline', 'chart', 'cards'];
const LANGS: [string, string, string][] = [
  ['Français', 'French (France)', 'fr'], ['Français (Canada)', 'French (Canada)', 'fr'], ['English (US)', 'English (US)', 'en'], ['English (UK)', 'English (UK)', 'en'],
  ['Español', 'Spanish (Spain)', 'es'], ['Español (México)', 'Spanish (Mexico)', 'es'], ['Português', 'Portuguese (Portugal)', 'pt'], ['Português (Brasil)', 'Portuguese (Brazil)', 'pt'],
  ['Deutsch', 'German', 'de'], ['Italiano', 'Italian', 'it'], ['Nederlands', 'Dutch', 'nl'], ['Русский', 'Russian', 'ru'], ['العربية', 'Arabic', 'ar'], ['中文', 'Simplified Chinese', 'zh'], ['日本語', 'Japanese', 'ja'],
];
const keep = (e: React.MouseEvent) => e.preventDefault();

export interface AiAsk { label: string; instruction: string; lang?: string }

// The same choices wherever the AI can rewrite: a passage, a block, a lesson, the course.
export const AiChoices: React.FC<{ busy?: boolean; onAsk: (a: AiAsk) => void; onMake?: (type: BlockType) => void }> = ({ busy, onAsk, onMake }) => {
  const { t } = useCourseContext();
  const [langs, setLangs] = useState(false);
  const row = (g: string, children: React.ReactNode) => <div key={g} role="group" aria-label={t(`ui.group.${g}`)}><span>{t(`ui.group.${g}`)}</span><div>{children}</div></div>;
  return (
    <>
      {GROUPS.map(([g, keys]) => row(g, keys.map((k) => <button type="button" key={k} disabled={busy} onMouseDown={keep} onClick={() => onAsk({ label: t(`ui.act.${k}`), instruction: REFINE[k] })}>{t(`ui.act.${k}`)}</button>)))}
      {row('translate', langs
        ? LANGS.map(([name, en, lang]) => <button type="button" key={en} disabled={busy} onMouseDown={keep} onClick={() => { setLangs(false); onAsk({ label: `${t('create.toolbar.actions.translate')} : ${name}`, instruction: `Translate everything into ${en}. Natural, idiomatic, nothing left untranslated.`, lang }); }}>{name}</button>)
        : <button type="button" disabled={busy} onMouseDown={keep} onClick={() => setLangs(true)}><Languages size={18} />{t('create.toolbar.selectLang')}</button>)}
      {onMake && row('make', FROM.map((k) => <button type="button" key={k} disabled={busy} onMouseDown={keep} onClick={() => onMake(k)}>{t(`ui.type.${k}`)}</button>))}
    </>
  );
};

// Rewrites a whole lesson, or every lesson of the course.
export const AiSheet: React.FC<{ course: Course; start: string; onClose: () => void; onRun: (lessonId: string, ask: AiAsk) => void }> = ({ course, start, onClose, onRun }) => {
  const { t } = useCourseContext();
  const [scope, setScope] = useState(start);
  const [text, setText] = useState('');
  const run = (a: AiAsk) => { onClose(); onRun(scope, a); };
  const free = () => { const x = text.trim(); if (x) run({ label: x, instruction: x }); };
  return (
    <Sheet open onClose={onClose} title={t('ui.aiTitle')} className="bm-aisheet">
      <label className="bm-field"><span>{t('ui.aiWhere')}</span>
        <select className="bm-inp" value={scope} onChange={(e) => setScope(e.target.value)}>
          <option value="">{t('ui.wholeCourse')}</option>
          {flat(course).filter((x) => !x.lesson.pending).map(({ lesson }) => <option key={lesson.id} value={lesson.id}>{nb(lesson.title)}</option>)}
        </select>
      </label>
      <div className={b('ai all')}><AiChoices onAsk={run} /></div>
      <form className="bm-line" onSubmit={(e) => { e.preventDefault(); free(); }}>
        <Grow value={text} onChange={setText} label={t('create.customInstruction')} placeholder={t('ui.askBlock')} onEnter={free} />
        <button className="bm-sq" aria-label={t('common.confirm')} disabled={!text.trim()}><Sparkles size={20} /></button>
      </form>
    </Sheet>
  );
};
