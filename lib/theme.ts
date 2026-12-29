import { readText, writeText } from './storage';

export type Theme = 'light' | 'dark' | 'oled';
export const getTheme = (): Theme => { const v = readText('blackmind_theme'); return v === 'light' || v === 'oled' ? v : 'dark'; };
export const applyTheme = (theme: Theme = getTheme()): void => {
  const html = document.documentElement;
  html.classList.toggle('dark', theme !== 'light');
  html.classList.toggle('oled-theme', theme === 'oled');
  if (theme === 'oled') html.style.setProperty('--gemini-bg', '#000000'); else html.style.removeProperty('--gemini-bg');
};
export const setTheme = (theme: Theme): void => { writeText('blackmind_theme', theme); applyTheme(theme); };
