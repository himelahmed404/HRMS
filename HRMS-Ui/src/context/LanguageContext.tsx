"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
} from "react";
import { bn } from "@/locales/bn";

export type Language = "en" | "bn";

const translations: Record<Language, Record<string, string>> = {
  en: {},
  bn,
};

interface LanguageContextValue {
  language: Language;
  setLanguage: (language: Language) => void;
  t: (text: string) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);
const LANGUAGE_CHANGED_EVENT = "hrms-language-changed";

const subscribeToLanguage = (onChange: () => void) => {
  window.addEventListener("storage", onChange);
  window.addEventListener(LANGUAGE_CHANGED_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(LANGUAGE_CHANGED_EVENT, onChange);
  };
};

const getLanguageSnapshot = (): Language =>
  localStorage.getItem("hrms_lang") === "bn" ? "bn" : "en";

const getServerLanguageSnapshot = (): Language => "en";

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const language = useSyncExternalStore(
    subscribeToLanguage,
    getLanguageSnapshot,
    getServerLanguageSnapshot,
  );
  const setLanguage = useCallback((next: Language) => {
    localStorage.setItem("hrms_lang", next);
    window.dispatchEvent(new Event(LANGUAGE_CHANGED_EVENT));
  }, []);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const value = useMemo<LanguageContextValue>(() => ({
    language,
    setLanguage,
    t: (text: string) => language === "bn" ? translations.bn[text] ?? text : text,
  }), [language, setLanguage]);

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error("useLanguage must be used inside LanguageProvider");
  }
  return context;
}
