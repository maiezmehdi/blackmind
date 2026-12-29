import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import fr from '../locales/fr.json';
import en from '../locales/en.json';
import { readText, writeText } from '../lib/storage';

const translations = { fr, en };

type Language = 'fr' | 'en';

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: string, variables?: Record<string, string | number>) => string;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [language, setLanguageState] = useState<Language>(() => {
    const saved = readText('blackmind_language');
    return (saved === 'fr' || saved === 'en') ? saved : 'fr';
  });

  useEffect(() => { document.documentElement.lang = language; }, [language]);

  const setLanguage = (lang: Language) => {
    setLanguageState(lang);
    writeText('blackmind_language', lang);
  };

  const t = useCallback((keyPath: string, variables?: Record<string, string | number>): string => {
    const keys = keyPath.split('.');
    let current: any = translations[language];

    for (const key of keys) {
      if (current && current[key] !== undefined) {
        current = current[key];
      } else {
        console.warn(`Translation key not found: ${keyPath}`);
        return keyPath;
      }
    }

    if (typeof current !== 'string') return keyPath;

    if (variables) {
      // "leçon(s)" follows the number given as {n}.
      const text: string = 'n' in variables ? current.replace(/\(s\)/g, Number(variables.n) > 1 || (language === 'en' && Number(variables.n) === 0) ? 's' : '') : current;
      return Object.keys(variables).reduce((str, key) => str.split(`{${key}}`).join(String(variables[key])), text);
    }
    
    return current;
  }, [language]);

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => {
  const context = useContext(LanguageContext);
  if (context === undefined) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
};
