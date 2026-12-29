import { Lesson } from '../types';
import { blockText } from './course';

const plain = (s: string) => s
  .replace(/```[\s\S]*?```/g, ' ').replace(/\$\$?[^$]*\$\$?/g, ' ').replace(/^\|.*\|$/gm, ' ')
  .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[*_`#>|]/g, '').replace(/\s+/g, ' ').trim();

// Long texts are cut into sentences: some browsers stop after 15 seconds.
export const speakLesson = (lesson: Lesson, lang: string, onEnd: () => void): (() => void) => {
  const synth = window.speechSynthesis;
  if (!synth) { onEnd(); return () => {}; }
  synth.cancel();
  const text = [lesson.title, ...lesson.content.filter((x) => ['text', 'insight', 'keypoints', 'steps'].includes(x.type)).map((x) => plain(x.type === 'insight' ? `${x.value?.title || ''}. ${x.value?.content || ''}` : blockText(x)))].join('. ');
  const parts = text.match(/[^.!?…]+[.!?…]*/g) || [];
  let stopped = false;
  const next = (i: number) => {
    if (stopped) return;
    if (i >= parts.length) { onEnd(); return; }
    const u = new SpeechSynthesisUtterance(parts[i]);
    u.lang = lang === 'en' ? 'en-US' : lang === 'fr' ? 'fr-FR' : lang;
    u.onend = () => next(i + 1);
    u.onerror = () => { if (!stopped) onEnd(); };
    synth.speak(u);
  };
  next(0);
  return () => { stopped = true; synth.cancel(); };
};
