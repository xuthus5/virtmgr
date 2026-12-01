#!/usr/bin/env node

import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const root = path.resolve(import.meta.dirname, "..");
const require = createRequire(import.meta.url);
const ts = require(path.join(root, "web/node_modules/typescript"));

const HAN_RE = /\p{Script=Han}/u;
const LETTER_RE = /[A-Za-z]/;
const SKIP_DIRS = new Set(["node_modules", "dist", "test-results", ".git"]);
const TRANSLATABLE_ATTRIBUTES = new Set([
  "alt",
  "aria-description",
  "aria-label",
  "aria-placeholder",
  "breadcrumb",
  "description",
  "hint",
  "label",
  "message",
  "placeholder",
  "title",
]);

function hasHan(value) {
  return HAN_RE.test(value);
}

function normalizeText(value) {
  return value.replace(/\s+/g, " ").trim();
}

function walkFiles(dir, result = []) {
  if (!fs.existsSync(dir)) return result;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkFiles(fullPath, result);
    } else if (entry.isFile()) {
      result.push(fullPath);
    }
  }
  return result;
}

function relative(file) {
  return path.relative(root, file).split(path.sep).join("/");
}

function featureFor(recordFile) {
  if (recordFile.startsWith("web/src/features/")) return recordFile.split("/")[3];
  if (recordFile.startsWith("web/src/components/")) return `components/${recordFile.split("/")[3]}`;
  if (recordFile.startsWith("web/src/lib/")) return "lib";
  if (recordFile.startsWith("web/src/api/")) return "api";
  if (recordFile.startsWith("web/src/")) return "app";
  if (recordFile.startsWith("web/e2e")) return "e2e";
  if (recordFile.startsWith("internal/")) return `backend/${recordFile.split("/")[1]}`;
  if (recordFile.startsWith("cmd/")) return "cmd";
  if (recordFile.startsWith("web/")) return "web-other";
  return "other";
}

function scopeFor(area) {
  if (area === "web-source") return "ui";
  if (area === "web-test" || area === "web-e2e") return "test";
  if (area === "go-source" || area === "go-test") return "backend";
  if (area === "html") return "html";
  return "other";
}

function backendGroupFor(recordFile) {
  if (recordFile.includes("/httpx/")) return "api-error";
  if (recordFile.endsWith("/events.go")) return "event";
  if (recordFile.endsWith("network_diagnostics.go")) return "network-diagnostics";
  if (/(^|\/)demo[^/]*\.go$/.test(recordFile) || recordFile.includes("/bootstrap/demo")) return "demo-data";
  if (recordFile.includes("/tasks/")) return "task-message";
  return "backend-message";
}

function scriptKind(file) {
  return file.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
}

function ownerName(parents) {
  for (let index = parents.length - 1; index >= 0; index -= 1) {
    const node = parents[index];
    if ((ts.isFunctionDeclaration(node) || ts.isMethodDeclaration(node) || ts.isGetAccessorDeclaration(node) || ts.isSetAccessorDeclaration(node)) && node.name && ts.isIdentifier(node.name)) {
      return node.name.text;
    }
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name)) {
      return node.name.text;
    }
    if (ts.isPropertyDeclaration(node) && ts.isIdentifier(node.name)) {
      return node.name.text;
    }
    if (ts.isPropertyAssignment(node) && ts.isIdentifier(node.name)) {
      return node.name.text;
    }
  }
  return "<module>";
}

function propertyContext(parents, node) {
  const parent = parents[parents.length - 1];
  if (parent && ts.isPropertyAssignment(parent) && parent.initializer === node && ts.isIdentifier(parent.name)) {
    return parent.name.text;
  }
  return "";
}

function attributeContext(parents, node) {
  const parent = parents[parents.length - 1];
  if (parent && ts.isJsxAttribute(parent) && parent.initializer === node && ts.isIdentifier(parent.name)) {
    return parent.name.text;
  }
  return "";
}

function callContext(parents, node) {
  const parent = parents[parents.length - 1];
  if (!parent || !ts.isCallExpression(parent)) return "";
  if (ts.isPropertyAccessExpression(parent.expression)) return parent.expression.name.text;
  if (ts.isIdentifier(parent.expression)) return parent.expression.text;
  return "";
}

function isModuleSpecifier(parents) {
  const parent = parents[parents.length - 1];
  if (!parent) return false;
  return ts.isImportDeclaration(parent)
    || ts.isExportDeclaration(parent)
    || ts.isImportTypeNode(parent)
    || ts.isExternalModuleReference(parent);
}

function isPropertyName(parents, node) {
  const parent = parents[parents.length - 1];
  if (!parent) return false;
  if ((ts.isPropertyAssignment(parent) || ts.isMethodDeclaration(parent) || ts.isPropertyDeclaration(parent)) && parent.name === node) return true;
  if (ts.isJsxAttribute(parent) && parent.name === node) return true;
  return false;
}

function templateLiteralText(node) {
  let value = node.head.text;
  for (const span of node.templateSpans) {
    value += "${...}" + span.literal.text;
  }
  return value;
}

function categoryFor(text, parents, node) {
  const attribute = attributeContext(parents, node);
  if (attribute) return `jsx-attribute:${attribute}`;
  const call = callContext(parents, node);
  if (text === "zh-CN" || text === "zh") return "locale";
  if (call === "DateTimeFormat" || call === "NumberFormat" || call === "toLocaleString" || call === "toLocaleDateString" || call === "toLocaleTimeString") return "locale";
  const property = propertyContext(parents, node);
  if (property) return `property:${property}`;
  if (call) return `call:${call}`;
  return "string-literal";
}

function addRecord(records, { area, file, line, column, category, text, owner, lang }) {
  const normalized = normalizeText(text);
  if (!normalized) return;
  const recordFile = relative(file);
  const scope = scopeFor(area);
  records.push({
    area,
    file: recordFile,
    feature: featureFor(recordFile),
    scope,
    backendGroup: scope === "backend" ? backendGroupFor(recordFile) : "",
    line,
    column,
    category,
    owner,
    lang,
    text: normalized,
  });
}

function scanTypeScriptFile(file, area, records) {
  const sourceText = fs.readFileSync(file, "utf8");
  const sourceFile = ts.createSourceFile(file, sourceText, ts.ScriptTarget.Latest, true, scriptKind(file));

  function visit(node, parents) {
    if (ts.isJsxText(node)) {
      const text = normalizeText(node.getText(sourceFile));
      if (text && (hasHan(text) || LETTER_RE.test(text))) {
        const position = sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile));
        addRecord(records, {
          area,
          file,
          line: position.line + 1,
          column: position.character + 1,
          category: "jsx-text",
          text,
          owner: ownerName(parents),
          lang: hasHan(text) ? "zh" : "en",
        });
      }
    } else if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      if (!isModuleSpecifier(parents) && !isPropertyName(parents, node)) {
        const text = node.text;
        const attribute = attributeContext(parents, node);
        const shouldRecord = hasHan(text)
          || text === "zh-CN"
          || text === "zh"
          || Boolean(attribute && TRANSLATABLE_ATTRIBUTES.has(attribute) && LETTER_RE.test(text));
        if (shouldRecord) {
          const position = sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile));
          addRecord(records, {
            area,
            file,
            line: position.line + 1,
            column: position.character + 1,
            category: categoryFor(text, parents, node),
            text,
            owner: ownerName(parents),
            lang: hasHan(text) ? "zh" : "en",
          });
        }
      }
    } else if (ts.isTemplateExpression(node)) {
      if (!isModuleSpecifier(parents)) {
        const text = templateLiteralText(node);
        if (hasHan(text) || text.includes("zh-CN")) {
          const position = sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile));
          addRecord(records, {
            area,
            file,
            line: position.line + 1,
            column: position.character + 1,
            category: categoryFor(text, parents, node),
            text,
            owner: ownerName(parents),
            lang: hasHan(text) ? "zh" : "en",
          });
        }
      }
    }

    ts.forEachChild(node, (child) => visit(child, [...parents, node]));
  }

  visit(sourceFile, []);
}

function scanGoFile(file, area, records) {
  const sourceText = fs.readFileSync(file, "utf8");
  const lines = sourceText.split(/\r?\n/);
  const funcs = [];
  for (let index = 0; index < lines.length; index += 1) {
    const match = lines[index].match(/^func\s+(?:\([^)]*\)\s*)?([A-Za-z_][A-Za-z0-9_]*)/);
    if (match) funcs.push({ line: index + 1, name: match[1] });
  }

  function ownerAt(line) {
    let current = "<module>";
    for (const item of funcs) {
      if (item.line > line) break;
      current = item.name;
    }
    return current;
  }

  let index = 0;
  let line = 1;
  let column = 1;
  let state = "code";
  let stringStartLine = 0;
  let stringStartColumn = 0;
  let buffer = "";

  function advance() {
    const char = sourceText[index];
    if (char === "\n") {
      line += 1;
      column = 1;
    } else {
      column += 1;
    }
    index += 1;
    return char;
  }

  while (index < sourceText.length) {
    const char = sourceText[index];
    const next = sourceText[index + 1];

    if (state === "code") {
      if (char === "/" && next === "/") {
        state = "line-comment";
        advance();
        advance();
      } else if (char === "/" && next === "*") {
        state = "block-comment";
        advance();
        advance();
      } else if (char === '"') {
        state = "string";
        stringStartLine = line;
        stringStartColumn = column;
        buffer = "";
        advance();
      } else if (char === "`") {
        state = "raw-string";
        stringStartLine = line;
        stringStartColumn = column;
        buffer = "";
        advance();
      } else {
        advance();
      }
    } else if (state === "line-comment") {
      advance();
      if (char === "\n") state = "code";
    } else if (state === "block-comment") {
      advance();
      if (char === "*" && sourceText[index] === "/") {
        advance();
        state = "code";
      }
    } else if (state === "string" || state === "raw-string") {
      if (state === "string" && char === "\\") {
        buffer += advance();
        if (index < sourceText.length) buffer += advance();
      } else if ((state === "string" && char === '"') || (state === "raw-string" && char === "`")) {
        advance();
        if (hasHan(buffer) || buffer === "zh-CN" || buffer === "zh") {
          addRecord(records, {
            area,
            file,
            line: stringStartLine,
            column: stringStartColumn,
            category: hasHan(buffer) ? "go-string" : "locale",
            text: buffer,
            owner: ownerAt(stringStartLine),
            lang: hasHan(buffer) ? "zh" : "en",
          });
        }
        state = "code";
      } else {
        buffer += advance();
      }
    }
  }
}

function scanHtmlFile(file, records) {
  const sourceText = fs.readFileSync(file, "utf8");
  const lines = sourceText.split(/\r?\n/);
  lines.forEach((lineText, index) => {
    const langMatch = lineText.match(/<html[^>]*\blang="([^"]*)"/i);
    if (langMatch) {
      addRecord(records, {
        area: "html",
        file,
        line: index + 1,
        column: lineText.indexOf("lang=") + 1,
        category: "html-lang",
        text: langMatch[1],
        owner: "<html>",
        lang: "en",
      });
    }
    if (hasHan(lineText)) {
      addRecord(records, {
        area: "html",
        file,
        line: index + 1,
        column: 1,
        category: "html-text",
        text: lineText,
        owner: "<html>",
        lang: "zh",
      });
    }
  });
}

const records = [];
const webSourceFiles = walkFiles(path.join(root, "web/src"));
for (const file of webSourceFiles) {
  if (!/\.(ts|tsx)$/.test(file)) continue;
  const area = /\.test\.(ts|tsx)$/.test(file) ? "web-test" : "web-source";
  scanTypeScriptFile(file, area, records);
}

for (const dirName of ["e2e", "e2e-writable", "e2e-compat"]) {
  for (const file of walkFiles(path.join(root, "web", dirName))) {
    if (/\.ts$/.test(file)) scanTypeScriptFile(file, "web-e2e", records);
  }
}

for (const dirName of ["internal", "cmd"]) {
  for (const file of walkFiles(path.join(root, dirName))) {
    if (!file.endsWith(".go")) continue;
    const area = file.endsWith("_test.go") ? "go-test" : "go-source";
    scanGoFile(file, area, records);
  }
}

scanHtmlFile(path.join(root, "web/index.html"), records);

records.sort((left, right) => left.file.localeCompare(right.file) || left.line - right.line || left.column - right.column);

const byArea = Object.groupBy(records, (record) => record.area);
const byCategory = Object.groupBy(records, (record) => record.category);
const byLang = Object.groupBy(records, (record) => record.lang);
const byFeature = Object.groupBy(records.filter((record) => record.area === "web-source" && record.lang === "zh"), (record) => record.feature);
const byBackendGroup = Object.groupBy(records.filter((record) => record.area === "go-source"), (record) => record.backendGroup);
const uniqueText = new Set(records.map((record) => record.text));
const byFile = Object.groupBy(records, (record) => record.file);
const fileCounts = Object.entries(byFile)
  .map(([file, items]) => ({
    file,
    total: items.length,
    unique: new Set(items.map((item) => item.text)).size,
    zh: items.filter((item) => item.lang === "zh").length,
    en: items.filter((item) => item.lang === "en").length,
  }))
  .sort((left, right) => right.total - left.total || left.file.localeCompare(right.file));

const output = {
  generatedAt: new Date().toISOString(),
  summary: {
    total: records.length,
    unique: uniqueText.size,
    files: fileCounts.length,
    byArea: Object.fromEntries(Object.entries(byArea).map(([area, items]) => [area, { total: items.length, unique: new Set(items.map((item) => item.text)).size, files: new Set(items.map((item) => item.file)).size }])),
    byCategory: Object.fromEntries(Object.entries(byCategory).map(([category, items]) => [category, items.length])),
    byLang: Object.fromEntries(Object.entries(byLang).map(([lang, items]) => [lang, items.length])),
    byFeature: Object.fromEntries(Object.entries(byFeature).map(([feature, items]) => [feature, { total: items.length, unique: new Set(items.map((item) => item.text)).size, files: new Set(items.map((item) => item.file)).size }])),
    byBackendGroup: Object.fromEntries(Object.entries(byBackendGroup).map(([group, items]) => [group, { total: items.length, unique: new Set(items.map((item) => item.text)).size, files: new Set(items.map((item) => item.file)).size }])),
  },
  fileCounts,
  records,
};

fs.mkdirSync(path.join(root, "docs/i18n"), { recursive: true });
fs.writeFileSync(path.join(root, "docs/i18n/hardcoded-inventory.json"), `${JSON.stringify(output, null, 2)}\n`);

function quoteTsv(value) {
  return String(value).replace(/\t/g, "\\t").replace(/\r?\n/g, "\\n");
}

function uniqueRows(items) {
  const groups = new Map();
  for (const item of items) {
    let group = groups.get(item.text);
    if (!group) {
      group = { text: item.text, count: 0, files: new Set(), features: new Set(), groups: new Set(), first: item };
      groups.set(item.text, group);
    }
    group.count += 1;
    group.files.add(item.file);
    if (item.feature) group.features.add(item.feature);
    if (item.backendGroup) group.groups.add(item.backendGroup);
  }
  return [...groups.values()].sort((left, right) => right.count - left.count || left.text.localeCompare(right.text));
}

const uiZh = records.filter((record) => record.area === "web-source" && record.lang === "zh");
const backendZh = records.filter((record) => record.area === "go-source");
const testZh = records.filter((record) => (record.area === "web-test" || record.area === "web-e2e") && record.lang === "zh");

function writeUniqueTsv(fileName, items, withGroup) {
  const rows = uniqueRows(items);
  const lines = [withGroup ? "text\tcount\tfeatures\tfiles\tfirst_location" : "text\tcount\tfiles\tfirst_location"];
  for (const row of rows) {
    const features = withGroup ? [...row.groups].sort().join(",") : [...row.features].sort().join(",");
    lines.push([quoteTsv(row.text), row.count, quoteTsv(features), quoteTsv([...row.files].sort().join(",")), quoteTsv(`${row.first.file}:${row.first.line}`)].join("\t"));
  }
  fs.writeFileSync(path.join(root, "docs/i18n", fileName), `${lines.join("\n")}\n`);
}

writeUniqueTsv("unique-ui-zh.tsv", uiZh, false);
writeUniqueTsv("unique-backend-zh.tsv", backendZh, true);
writeUniqueTsv("unique-test-zh.tsv", testZh, false);

function markdownEscape(value) {
  return value.replace(/\\/g, "\\\\").replace(/\|/g, "\\|").replace(/`/g, "\\`");
}

const lines = [];
lines.push("# Hardcoded UI String Inventory");
lines.push("");
lines.push(`Generated: ${output.generatedAt}`);
lines.push("");
lines.push("## Summary");
lines.push("");
lines.push(`- Total occurrences: **${output.summary.total}**`);
lines.push(`- Unique strings: **${output.summary.unique}**`);
lines.push(`- Files: **${output.summary.files}**`);
lines.push("");
lines.push("### By area");
lines.push("");
lines.push("| Area | Occurrences | Unique | Files |");
lines.push("| --- | ---: | ---: | ---: |");
for (const [area, stats] of Object.entries(output.summary.byArea).sort((left, right) => right[1].total - left[1].total)) {
  lines.push(`| \`${area}\` | ${stats.total} | ${stats.unique} | ${stats.files} |`);
}
lines.push("");
lines.push("### By category");
lines.push("");
lines.push("| Category | Occurrences |");
lines.push("| --- | ---: |");
for (const [category, count] of Object.entries(output.summary.byCategory).sort((left, right) => right[1] - left[1])) {
  lines.push(`| \`${category}\` | ${count} |`);
}
lines.push("");
lines.push("### Frontend UI Chinese strings by feature");
lines.push("");
lines.push("| Feature | Occurrences | Unique | Files |");
lines.push("| --- | ---: | ---: | ---: |");
for (const [feature, stats] of Object.entries(output.summary.byFeature).sort((left, right) => right[1].total - left[1].total)) {
  lines.push(`| \`${feature}\` | ${stats.total} | ${stats.unique} | ${stats.files} |`);
}
lines.push("");
lines.push("### Backend Chinese strings by area");
lines.push("");
lines.push("| Backend group | Occurrences | Unique | Files |");
lines.push("| --- | ---: | ---: | ---: |");
for (const [group, stats] of Object.entries(output.summary.byBackendGroup).sort((left, right) => right[1].total - left[1].total)) {
  lines.push(`| \`${group}\` | ${stats.total} | ${stats.unique} | ${stats.files} |`);
}
lines.push("");
lines.push("## Files by occurrence count");
lines.push("");
lines.push("| File | Occurrences | Unique | Chinese | Other UI text |");
lines.push("| --- | ---: | ---: | ---: | ---: |");
for (const item of fileCounts) {
  lines.push(`| \`${item.file}\` | ${item.total} | ${item.unique} | ${item.zh} | ${item.en} |`);
}
lines.push("");
lines.push("## Non-Chinese UI literals");
lines.push("");
lines.push("These are JSX text/attribute values without Chinese characters. Review for glossary terms or missing translation.");
lines.push("");
const englishItems = records.filter((record) => record.lang === "en" && record.area !== "go-source" && record.area !== "go-test");
const englishUnique = [...new Set(englishItems.map((item) => item.text))].sort((left, right) => left.localeCompare(right));
for (const text of englishUnique) {
  lines.push(`- \`${markdownEscape(text)}\``);
}
lines.push("");
lines.push("## Full inventory");

let currentFile = "";
for (const record of records) {
  if (record.file !== currentFile) {
    currentFile = record.file;
    lines.push("");
    lines.push(`### \`${currentFile}\``);
    lines.push("");
    lines.push("| Line | Category | Owner | Lang | Text |");
    lines.push("| ---: | --- | --- | --- | --- |");
  }
  lines.push(`| ${record.line}:${record.column} | \`${record.category}\` | \`${markdownEscape(record.owner)}\` | ${record.lang} | \`${markdownEscape(record.text)}\` |`);
}

fs.writeFileSync(path.join(root, "docs/i18n/hardcoded-inventory.md"), `${lines.join("\n")}\n`);

console.log(JSON.stringify(output.summary, null, 2));
