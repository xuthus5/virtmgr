#!/usr/bin/env node

import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const sourcePath = path.join(root, "docs/i18n/unique-backend-zh.tsv");
const cachePath = "/tmp/i18n-mm/backend-translations.json";
const outputPath = path.join(root, "web/src/i18n/locales/server-en.json");

const overrides = {
  "用户名或密码错误": "Invalid username or password",
  "备份完成": "Backup completed",
};

if (!fs.existsSync(cachePath)) {
  throw new Error(`Backend translation cache not found: ${cachePath}`);
}

const sources = fs.readFileSync(sourcePath, "utf8")
  .split("\n")
  .slice(1)
  .map((line) => line.split("\t")[0])
  .filter(Boolean);
const translations = new Map(JSON.parse(fs.readFileSync(cachePath, "utf8")).map((row) => [row.text, row.english]));
const output = {};

for (const source of sources) {
  const english = overrides[source] ?? translations.get(source);
  if (!english || /\p{Script=Han}/u.test(english)) continue;
  output[source] = english;
}

fs.writeFileSync(outputPath, `${JSON.stringify(output, null, 2)}\n`);
console.log(JSON.stringify({ sources: sources.length, translated: Object.keys(output).length }, null, 2));
