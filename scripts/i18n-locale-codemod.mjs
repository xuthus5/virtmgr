#!/usr/bin/env node

import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const root = path.resolve(import.meta.dirname, "..");
const require = createRequire(import.meta.url);
const ts = require(path.join(root, "web/node_modules/typescript"));
const sourceRoot = path.join(root, "web/src");
const i18nRoot = path.join(sourceRoot, "i18n");

function walk(dir, result = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === "dist") continue;
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(file, result);
    else if (entry.isFile() && /\.(ts|tsx)$/.test(file)) result.push(file);
  }
  return result;
}

function applyEdits(source, edits) {
  let output = source;
  for (const edit of [...edits].sort((a, b) => b.start - a.start)) {
    output = output.slice(0, edit.start) + edit.text + output.slice(edit.end);
  }
  return output;
}

const files = walk(sourceRoot).filter((file) => !file.startsWith(i18nRoot + path.sep) && !/\.test\.(ts|tsx)$/.test(file));
let changed = 0;

for (const file of files) {
  const source = fs.readFileSync(file, "utf8");
  const sourceFile = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, file.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const edits = [];
  let needsLocale = false;

  function visit(node) {
    if (ts.isStringLiteral(node) && node.text === "zh-CN") {
      needsLocale = true;
      edits.push({ start: node.getStart(sourceFile), end: node.getEnd(), text: "currentLocale()" });
    }
    ts.forEachChild(node, visit);
  }

  visit(sourceFile);
  if (!needsLocale) continue;

  const existing = source.match(/^import\s*\{([^}]*)\}\s*from\s*["']@\/i18n["'];?\s*$/m);
  if (existing) {
    const names = existing[1].split(",").map((name) => name.trim()).filter(Boolean);
    if (!names.includes("currentLocale")) names.unshift("currentLocale");
    edits.push({ start: existing.index, end: existing.index + existing[0].length, text: `import { ${names.join(", ")} } from "@/i18n";` });
  } else {
    edits.push({ start: 0, end: 0, text: 'import { currentLocale } from "@/i18n";\n' });
  }

  fs.writeFileSync(file, applyEdits(source, edits));
  changed += 1;
}

console.log(JSON.stringify({ changedFiles: changed }, null, 2));
