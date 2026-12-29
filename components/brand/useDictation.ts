import { useCallback, useEffect, useRef, useState } from 'react';

// Speech to text with the browser's own recogniser: no key, no quota.
export const useDictation = (lang: string, onText: (text: string) => void) => {
  const rec = useRef<any>(null);
  const [on, setOn] = useState(false);
  const emit = useRef(onText);
  emit.current = onText;
  const supported = typeof window !== 'undefined' && !!((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);

  const stop = useCallback(() => {
    try { rec.current?.stop(); } catch { /* already stopped */ }
    rec.current = null;
    setOn(false);
  }, []);

  const start = useCallback((before: string) => {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) return;
    const r = new SR();
    r.lang = lang === 'en' ? 'en-US' : 'fr-FR';
    r.continuous = true;
    r.interimResults = true;
    let kept = before.trim() ? `${before.trim()} ` : '';
    r.onresult = (e: any) => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) kept += `${e.results[i][0].transcript.trim()} `;
        else interim += e.results[i][0].transcript;
      }
      emit.current((kept + interim).trimStart());
    };
    r.onerror = stop;
    r.onend = () => setOn(false);
    rec.current = r;
    try { r.start(); setOn(true); } catch { setOn(false); }
  }, [lang, stop]);

  useEffect(() => stop, [stop]);
  return { on, supported, toggle: (before: string) => (on ? stop() : start(before)) };
};
