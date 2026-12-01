import { createElement, Fragment, type ReactNode } from "react";
import en from "./locales/en.json";
import zhCN from "./locales/zh-CN.json";

export type Language = "en" | "zh-CN";

export const LANGUAGE_STORAGE_KEY = "virtmgr-language";
export const SUPPORTED_LANGUAGES: readonly Language[] = ["en", "zh-CN"];

type MessageTable = Record<string, string>;

const resources: Record<Language, MessageTable> = {
  en: en as MessageTable,
  "zh-CN": zhCN as MessageTable,
};

function normalizeLanguage(value: unknown): Language {
  return value === "zh-CN" || value === "zh" ? "zh-CN" : "en";
}

function readLanguage(): Language {
  if (typeof window === "undefined") return "en";
  try {
    return normalizeLanguage(window.localStorage.getItem(LANGUAGE_STORAGE_KEY));
  } catch {
    return "en";
  }
}

let language: Language = readLanguage();

function applyDocumentLanguage() {
  if (typeof document !== "undefined") document.documentElement.lang = language;
}

applyDocumentLanguage();

export function initializeI18n() {
  language = readLanguage();
  applyDocumentLanguage();
}

export function getLanguage(): Language {
  return language;
}

export function currentLocale(): string {
  return language === "zh-CN" ? "zh-CN" : "en-US";
}

export type PunctuationKind = "sentence" | "list" | "clause" | "enum" | "label" | "question";

const punctuationByLanguage: Record<Language, Record<PunctuationKind, string>> = {
  en: { sentence: ".", list: ", ", clause: "; ", enum: ", ", label: ": ", question: "?" },
  "zh-CN": { sentence: "。", list: "，", clause: "；", enum: "、", label: "：", question: "？" },
};

export function punctuation(kind: PunctuationKind): string {
  return punctuationByLanguage[language][kind];
}

export function parenthesize(value: string): string {
  return language === "zh-CN" ? `（${value}）` : ` (${value})`;
}

export function quoteText(value: string): string {
  return language === "zh-CN" ? `“${value}”` : `"${value}"`;
}

function messageValue(key: string): string {
  const table = resources[language] ?? resources.en;
  return table[key] ?? resources.en[key] ?? key;
}

export function i18nT(key: string, options?: Record<string, unknown>): string {
  let value = messageValue(key);
  if (options) {
    value = value.replace(/{{\s*([\w.-]+)\s*}}/g, (_, name: string) => {
      const replacement = options[name];
      return replacement === undefined || replacement === null ? "" : String(replacement);
    });
  }
  return value;
}

export function i18nTN(key: string, options?: Record<string, unknown>): ReactNode {
  const template = messageValue(key);
  if (!options) return template;

  const children: ReactNode[] = [];
  let cursor = 0;
  template.replace(/{{\s*([\w.-]+)\s*}}/g, (match, name: string, offset: number) => {
    children.push(template.slice(cursor, offset));
    children.push((options[name] ?? "") as ReactNode);
    cursor = offset + match.length;
    return match;
  });
  children.push(template.slice(cursor));
  return createElement(Fragment, null, ...children);
}

export function applyLanguage(next: Language) {
  language = normalizeLanguage(next);
  try {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
  } catch {
    // The active language still changes when storage is unavailable.
  }
  applyDocumentLanguage();
}

export function setLanguage(next: Language) {
  applyLanguage(next);
  if (typeof window !== "undefined") {
    try {
      window.location.reload();
    } catch {
      // Tests and embedded runtimes may not implement reload.
    }
  }
}
