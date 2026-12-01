import fs from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import en from "./locales/en.json";
import zhCN from "./locales/zh-CN.json";
import { applyLanguage, getLanguage, i18nT, i18nTN, initializeI18n, LANGUAGE_STORAGE_KEY } from ".";
import { localizeServerText } from "./server-text";

const sourceRoot = path.resolve(import.meta.dirname, "..");
const hanPattern = /\p{Script=Han}/u;

function sourceFiles(dir: string, files: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "i18n" || entry.name === "node_modules") continue;
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) sourceFiles(fullPath, files);
    else if (/\.(ts|tsx)$/.test(entry.name) && !/\.test\.(ts|tsx)$/.test(entry.name)) files.push(fullPath);
  }
  return files;
}

describe("i18n resources", () => {
  beforeEach(() => {
    window.localStorage.clear();
    initializeI18n();
  });

  afterEach(() => {
    applyLanguage("zh-CN");
  });

  it("defaults to English", () => {
    expect(getLanguage()).toBe("en");
    expect(i18nT("common.m-4d0b4688")).toBe("Cancel");
  });

  it("switches to Chinese and persists the selection", () => {
    applyLanguage("zh-CN");
    expect(getLanguage()).toBe("zh-CN");
    expect(window.localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe("zh-CN");
    expect(i18nT("common.m-4d0b4688")).toBe("取消");
  });

  it("keeps English and Chinese resources in sync", () => {
    expect(Object.keys(en).sort()).toEqual(Object.keys(zhCN).sort());
  });

  it("does not contain untranslated Chinese in the English resource", () => {
    const untranslated = Object.entries(en).filter(([, value]) => hanPattern.test(value));
    expect(untranslated).toEqual([]);
  });

  it("contains every key referenced by UI source files", () => {
    const missing = new Set<string>();
    for (const file of sourceFiles(sourceRoot)) {
      const source = fs.readFileSync(file, "utf8");
      for (const match of source.matchAll(/i18nTN?\(\s*"([^"]+)"/g)) {
        if (!(match[1] in en)) missing.add(`${match[1]} (${path.relative(sourceRoot, file)})`);
      }
    }
    expect([...missing]).toEqual([]);
  });

  it("interpolates placeholders", () => {
    expect(i18nT("vms.m-f2dc797b", { p0: 4 })).toBe("Total 4 virtual machines");
  });

  it("preserves React nodes in JSX templates", () => {
    const markup = renderToStaticMarkup(createElement("div", null, i18nTN("common.m-d70560b3", {
      p0: createElement("svg", { "data-testid": "icon" }),
    })));
    expect(markup).toContain("<svg");
    expect(markup).toContain("Confirm Deletion");
    expect(markup).not.toContain("[object Object]");
  });

  it("localizes exact and formatted server messages", () => {
    expect(localizeServerText("正在复制磁盘 2/4", "fallback")).toBe("Copying disk 2/4");
    expect(localizeServerText("服务端未知消息", "Server details are unavailable.")).toBe("Server details are unavailable.");
    applyLanguage("zh-CN");
    expect(localizeServerText("正在复制磁盘 2/4", "fallback")).toBe("正在复制磁盘 2/4");
  });
});
