import { getLanguage } from "@/i18n";
import serverEn from "./locales/server-en.json";

const HAN_RE = /\p{Script=Han}/u;
const FORMAT_TOKEN_RE = /%[+#0\- .0-9]*[sdvqfo]/g;
const SERVER_EN = serverEn as Record<string, string>;

type ServerTemplate = {
  pattern: RegExp;
  translation: string;
  placeholders: number;
};

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function compileTemplate(source: string, translation: string): ServerTemplate | null {
  const tokens = [...source.matchAll(FORMAT_TOKEN_RE)];
  if (!tokens.length) return null;
  let cursor = 0;
  let pattern = "^";
  for (const token of tokens) {
    pattern += escapeRegExp(source.slice(cursor, token.index));
    pattern += "([\\s\\S]+?)";
    cursor = token.index + token[0].length;
  }
  pattern += `${escapeRegExp(source.slice(cursor))}$`;
  return {
    pattern: new RegExp(pattern),
    translation,
    placeholders: translation.match(FORMAT_TOKEN_RE)?.length ?? 0,
  };
}

const templates = Object.entries(SERVER_EN)
  .map(([source, translation]) => compileTemplate(source, translation))
  .filter((template): template is ServerTemplate => template !== null)
  .sort((left, right) => right.placeholders - left.placeholders);

function fillTemplate(template: ServerTemplate, values: string[]): string {
  if (template.placeholders !== values.length) return template.translation;
  let index = 0;
  return template.translation.replace(FORMAT_TOKEN_RE, () => values[index++] ?? "");
}

export function localizeServerText(value: string | null | undefined, fallback?: string): string {
  if (!value) return value ?? "";
  if (getLanguage() !== "en" || !HAN_RE.test(value)) return value;

  const direct = SERVER_EN[value];
  if (direct) return direct;

  for (const template of templates) {
    const match = value.match(template.pattern);
    if (match) return fillTemplate(template, match.slice(1));
  }

  return fallback ?? value;
}
