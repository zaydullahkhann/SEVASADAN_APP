import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import enTranslations from '../locales/en.json';
import hindiTranslations from '../locales/hindi.json';

export type LanguageCode = 'en' | 'hi';

interface LanguageContextType {
  language: LanguageCode;
  setLanguage: (lang: LanguageCode) => Promise<void>;
  toggleLanguage: () => Promise<void>;
  t: (key: string, defaultText?: string) => string;
  isHindi: boolean;
}

const STORAGE_KEY = '@sevasadan_app_language';

const translations: Record<LanguageCode, any> = {
  en: enTranslations,
  hi: hindiTranslations,
};

const LanguageContext = createContext<LanguageContextType>({
  language: 'en',
  setLanguage: async () => {},
  toggleLanguage: async () => {},
  t: (key: string, defaultText?: string) => defaultText || key,
  isHindi: false,
});

let currentAppLanguage: LanguageCode = 'en';

export const getAppLanguage = (): LanguageCode => currentAppLanguage;

export const translate = (key: string, defaultText?: string): string => {
  if (!key) return defaultText || '';
  const langData = translations[currentAppLanguage] || translations.en;
  const fallbackData = translations.en;

  const getVal = (obj: any, path: string) => {
    if (!obj) return undefined;
    const parts = path.split('.');
    let curr = obj;
    for (const p of parts) {
      if (curr && typeof curr === 'object' && p in curr) {
        curr = curr[p];
      } else {
        return undefined;
      }
    }
    return typeof curr === 'string' ? curr : undefined;
  };

  const currentVal = getVal(langData, key);
  if (currentVal !== undefined) return currentVal;
  const fallbackVal = getVal(fallbackData, key);
  if (fallbackVal !== undefined) return fallbackVal;
  return defaultText !== undefined ? defaultText : key;
};

export const LanguageProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [language, setLanguageState] = useState<LanguageCode>('en');

  useEffect(() => {
    // Load persisted language choice on startup
    const loadStoredLanguage = async () => {
      try {
        const stored = await AsyncStorage.getItem(STORAGE_KEY);
        if (stored === 'hi' || stored === 'en') {
          currentAppLanguage = stored;
          setLanguageState(stored);
        }
      } catch (e) {
        console.log('[I18N] Error loading saved language:', e);
      }
    };
    loadStoredLanguage();
  }, []);

  const setLanguage = async (newLang: LanguageCode) => {
    try {
      currentAppLanguage = newLang;
      setLanguageState(newLang);
      await AsyncStorage.setItem(STORAGE_KEY, newLang);
    } catch (e) {
      console.log('[I18N] Error saving language:', e);
    }
  };

  const toggleLanguage = async () => {
    const nextLang: LanguageCode = language === 'en' ? 'hi' : 'en';
    await setLanguage(nextLang);
  };

  /**
   * Translate key with fallback support:
   * Supports dot-notation, e.g. t('auth.login') or t('common.cancel', 'Cancel')
   */
  const t = (key: string, defaultText?: string): string => {
    if (!key) return defaultText || '';

    const langData = translations[language] || translations.en;
    const fallbackData = translations.en;

    // Helper to traverse object path
    const getVal = (obj: any, path: string) => {
      if (!obj) return undefined;
      const parts = path.split('.');
      let curr = obj;
      for (const p of parts) {
        if (curr && typeof curr === 'object' && p in curr) {
          curr = curr[p];
        } else {
          return undefined;
        }
      }
      return typeof curr === 'string' ? curr : undefined;
    };

    // 1. Try finding key in current language
    const currentVal = getVal(langData, key);
    if (currentVal !== undefined) return currentVal;

    // 2. Try fallback language (en)
    const fallbackVal = getVal(fallbackData, key);
    if (fallbackVal !== undefined) return fallbackVal;

    // 3. Return provided default text or original key
    return defaultText !== undefined ? defaultText : key;
  };

  return (
    <LanguageContext.Provider
      value={{
        language,
        setLanguage,
        toggleLanguage,
        t,
        isHindi: language === 'hi',
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => useContext(LanguageContext);
export const useTranslation = () => {
  const { t, language, setLanguage, toggleLanguage, isHindi } = useContext(LanguageContext);
  return { t, language, setLanguage, toggleLanguage, isHindi };
};
