#!/usr/bin/env node

import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const root = path.resolve(import.meta.dirname, "..");
const require = createRequire(import.meta.url);
const ts = require(path.join(root, "web/node_modules/typescript"));
const sourceRoot = path.join(root, "web/src");

function walk(dir, files = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(fullPath, files);
    else if (/\.(ts|tsx)$/.test(entry.name) && !/\.test\.(ts|tsx)$/.test(entry.name)) files.push(fullPath);
  }
  return files;
}

function containsJsx(node) {
  let found = false;
  function visit(current) {
    if (found) return;
    if (ts.isJsxElement(current) || ts.isJsxSelfClosingElement(current) || ts.isJsxFragment(current)) {
      found = true;
      return;
    }
    ts.forEachChild(current, visit);
  }
  visit(node);
  return found;
}

function applyEdits(source, edits) {
  let output = source;
  for (const edit of [...edits].sort((left, right) => right.start - left.start)) {
    output = output.slice(0, edit.start) + edit.text + output.slice(edit.end);
  }
  return output;
}

let changedFiles = 0;
let changedCalls = 0;
for (const file of walk(sourceRoot)) {
  if (file.endsWith(path.join("i18n", "index.ts"))) continue;
  const source = fs.readFileSync(file, "utf8");
  const sourceFile = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, file.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const edits = [];

  function visit(node) {
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === "i18nT" && node.arguments[1] && containsJsx(node.arguments[1])) {
      edits.push({ start: node.expression.getStart(sourceFile), end: node.expression.getEnd(), text: "i18nTN" });
    }
    ts.forEachChild(node, visit);
  }
  visit(sourceFile);
  if (!edits.length) continue;

  const importMatch = source.match(/^import\s*\{([^}]*)\}\s*from\s*"@\/i18n";/m);
  const importEdit = importMatch
    ? { start: importMatch.index, end: importMatch.index + importMatch[0].length, text: `import {${importMatch[1].replace(/\s+/g, " ").replace(/\s*,\s*$/, "")}, i18nTN } from "@/i18n";` }
    : null;
  if (importEdit) edits.push(importEdit);
  const output = applyEdits(source, edits);
  fs.writeFileSync(file, output);
  changedFiles += 1;
  changedCalls += edits.filter((edit) => edit.text === "i18nTN").length;
}

console.log(JSON.stringify({ changedFiles, changedCalls }, null, 2));
