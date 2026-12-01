#!/usr/bin/env node

import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const root = path.resolve(import.meta.dirname, "..");
const require = createRequire(import.meta.url);
const ts = require(path.join(root, "web/node_modules/typescript"));

const HAN_RE = /\p{Script=Han}/u;
const SKIP_DIRS = new Set(["node_modules", "dist", "test-results", ".git"]);
const SOURCE_ROOT = path.join(root, "web/src");
const I18N_ROOT = path.join(SOURCE_ROOT, "i18n");
const IMPORT_STATEMENT = 'import { i18nT } from "@/i18n";';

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

function featureFor(file) {
  const recordFile = relative(file);
  if (recordFile.startsWith("web/src/features/")) return recordFile.split("/")[3];
  if (recordFile.startsWith("web/src/components/")) return `components/${recordFile.split("/")[3]}`;
  if (recordFile.startsWith("web/src/lib/")) return "lib";
  if (recordFile.startsWith("web/src/api/")) return "api";
  return "app";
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
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name)) return node.name.text;
    if (ts.isPropertyDeclaration(node) && ts.isIdentifier(node.name)) return node.name.text;
    if (ts.isPropertyAssignment(node) && ts.isIdentifier(node.name)) return node.name.text;
  }
  return "<module>";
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

function isJsxAttributeInitializer(parents, node) {
  const parent = parents[parents.length - 1];
  return Boolean(parent && ts.isJsxAttribute(parent) && parent.initializer === node);
}

function containsHanNode(node, sourceFile) {
  let found = false;
  function visit(child) {
    if (found) return;
    if (ts.isStringLiteral(child) || ts.isNoSubstitutionTemplateLiteral(child)) {
      if (hasHan(child.text)) found = true;
      return;
    }
    if (ts.isTemplateExpression(child)) {
      if (hasHan(child.head.text) || child.templateSpans.some((span) => hasHan(span.literal.text))) found = true;
      return;
    }
    if (ts.isJsxText(child)) {
      if (hasHan(child.getText(sourceFile))) found = true;
      return;
    }
    ts.forEachChild(child, visit);
  }
  visit(node);
  return found;
}

function isGroupableExpression(node, sourceFile) {
  if (!ts.isJsxExpression(node) || !node.expression) return false;
  const expression = node.expression;
  if (ts.isJsxElement(expression) || ts.isJsxSelfClosingElement(expression) || ts.isJsxFragment(expression)) return false;
  return !containsHanNode(expression, sourceFile);
}

function templateUnit(node, sourceFile) {
  let text = node.head.text;
  const expressions = [];
  for (const span of node.templateSpans) {
    const key = `p${expressions.length}`;
    text += `{{${key}}}` + span.literal.text;
    expressions.push({ key, expression: span.expression.getText(sourceFile) });
  }
  return { text: normalizeText(text), expressions };
}

function stringUnit(node) {
  return { text: normalizeText(node.text), expressions: [] };
}

function jsxTextUnit(text) {
  return { text: normalizeText(text), expressions: [] };
}

function lineOf(sourceFile, node) {
  const position = sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile));
  return { line: position.line + 1, column: position.character + 1 };
}

function collectFile(file) {
  const sourceText = fs.readFileSync(file, "utf8");
  const sourceFile = ts.createSourceFile(file, sourceText, ts.ScriptTarget.Latest, true, scriptKind(file));
  const units = [];
  const groupRanges = [];

  function addUnit(node, category, unit) {
    const position = lineOf(sourceFile, node);
    units.push({
      file: relative(file),
      feature: featureFor(file),
      line: position.line,
      column: position.column,
      category,
      text: unit.text,
      expressions: unit.expressions,
    });
  }

  function collectGroups(node, parents) {
    if (ts.isJsxElement(node) || ts.isJsxFragment(node)) {
      const children = node.children;
      let index = 0;
      while (index < children.length) {
        let end = index;
        while (end < children.length) {
          const child = children[end];
          if (ts.isJsxText(child) || isGroupableExpression(child, sourceFile)) {
            end += 1;
          } else {
            break;
          }
        }
        if (end > index) {
          const group = children.slice(index, end);
          const rawText = group.map((child) => ts.isJsxText(child) ? child.getText(sourceFile) : `{{p${group.filter((item) => !ts.isJsxText(item) && item.getStart(sourceFile) < child.getStart(sourceFile)).length}}}`).join("");
          if (hasHan(rawText)) {
            let text = "";
            const expressions = [];
            for (const child of group) {
              if (ts.isJsxText(child)) {
                text += child.getText(sourceFile);
              } else {
                const key = `p${expressions.length}`;
                text += `{{${key}}}`;
                expressions.push({ key, expression: child.expression.getText(sourceFile) });
              }
            }
            groupRanges.push({ start: group[0].getStart(sourceFile), end: group[group.length - 1].getEnd() });
            const startNode = group[0];
            const position = lineOf(sourceFile, startNode);
            units.push({
              file: relative(file),
              feature: featureFor(file),
              line: position.line,
              column: position.column,
              category: "jsx-group",
              text: normalizeText(text),
              expressions,
            });
          }
          index = end;
        } else {
          index += 1;
        }
      }
    }
    ts.forEachChild(node, (child) => collectGroups(child, [...parents, node]));
  }

  collectGroups(sourceFile, []);

  function covered(node) {
    const start = node.getStart(sourceFile);
    return groupRanges.some((range) => start >= range.start && start < range.end);
  }

  function visit(node, parents) {
    if (covered(node)) return;

    if (ts.isJsxElement(node) || ts.isJsxFragment(node)) {
      const attributes = ts.isJsxElement(node) ? node.openingElement.attributes : undefined;
      if (attributes) {
        for (const property of attributes.properties) visit(property, [...parents, node]);
      }
      for (const child of node.children) visit(child, [...parents, node]);
      return;
    }

    if (ts.isJsxSelfClosingElement(node)) {
      for (const property of node.attributes.properties) visit(property, [...parents, node]);
      return;
    }

    if (ts.isJsxAttribute(node)) {
      if (node.initializer) visit(node.initializer, [...parents, node]);
      return;
    }

    if (ts.isJsxText(node)) {
      const text = normalizeText(node.getText(sourceFile));
      if (hasHan(text)) addUnit(node, "jsx-text-fragment", jsxTextUnit(text));
      return;
    }

    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      if (!isModuleSpecifier(parents) && !isPropertyName(parents, node) && hasHan(node.text)) {
        addUnit(node, isJsxAttributeInitializer(parents, node) ? "jsx-attribute" : "string", stringUnit(node));
      }
      return;
    }

    if (ts.isTemplateExpression(node)) {
      const unit = templateUnit(node, sourceFile);
      if (hasHan(unit.text)) {
        addUnit(node, isJsxAttributeInitializer(parents, node) ? "jsx-attribute-template" : "template", unit);
      } else {
        for (const span of node.templateSpans) visit(span.expression, [...parents, node]);
      }
      return;
    }

    ts.forEachChild(node, (child) => visit(child, [...parents, node]));
  }

  visit(sourceFile, []);
  return units;
}

function allSourceFiles() {
  return walkFiles(SOURCE_ROOT)
    .filter((file) => /\.(ts|tsx)$/.test(file))
    .filter((file) => !/\.test\.(ts|tsx)$/.test(file))
    .filter((file) => !file.startsWith(I18N_ROOT + path.sep));
}

function collect() {
  const records = [];
  for (const file of allSourceFiles()) records.push(...collectFile(file));
  const grouped = new Map();
  for (const record of records) {
    let group = grouped.get(record.text);
    if (!group) {
      group = {
        text: record.text,
        count: 0,
        categorySet: new Set(),
        featureSet: new Set(),
        files: new Set(),
        first: record,
      };
      grouped.set(record.text, group);
    }
    group.count += 1;
    group.categorySet.add(record.category);
    group.featureSet.add(record.feature);
    group.files.add(record.file);
  }
  const units = [...grouped.values()].sort((left, right) => right.count - left.count || left.text.localeCompare(right.text));
  fs.mkdirSync(path.join(root, "docs/i18n"), { recursive: true });
  fs.writeFileSync(path.join(root, "docs/i18n/translation-units.json"), `${JSON.stringify({
    generatedAt: new Date().toISOString(),
    totalOccurrences: records.length,
    uniqueUnits: units.length,
    units: units.map((unit) => ({
      text: unit.text,
      count: unit.count,
      categories: [...unit.categorySet].sort(),
      features: [...unit.featureSet].sort(),
      files: [...unit.files].sort(),
      first: unit.first,
    })),
  }, null, 2)}\n`);
  const lines = ["text\tcount\tcategories\tfeatures\tfiles\tfirst_location"];
  for (const unit of units) {
    lines.push([
      unit.text.replace(/\t/g, "\\t"),
      unit.count,
      [...unit.categorySet].sort().join(","),
      [...unit.featureSet].sort().join(","),
      [...unit.files].sort().join(","),
      `${unit.first.file}:${unit.first.line}`,
    ].join("\t"));
  }
  fs.writeFileSync(path.join(root, "docs/i18n/translation-units.tsv"), `${lines.join("\n")}\n`);
  console.log(JSON.stringify({ totalOccurrences: records.length, uniqueUnits: units.length }, null, 2));
}

function loadJson(file) {
  return JSON.parse(fs.readFileSync(path.join(root, file), "utf8"));
}

function applyEdits(sourceText, edits) {
  const sorted = [...edits].sort((left, right) => right.start - left.start || right.end - left.end);
  let output = sourceText;
  for (const edit of sorted) {
    output = output.slice(0, edit.start) + edit.text + output.slice(edit.end);
  }
  return output;
}

function callText(key, expressions) {
  if (!expressions.length) return `i18nT(${JSON.stringify(key)})`;
  const entries = expressions.map((item) => `${item.key}: (${item.expression})`).join(", ");
  return `i18nT(${JSON.stringify(key)}, { ${entries} })`;
}

function collectEditsForFile(file, sourceToKey, missing) {
  const sourceText = fs.readFileSync(file, "utf8");
  const sourceFile = ts.createSourceFile(file, sourceText, ts.ScriptTarget.Latest, true, scriptKind(file));
  const edits = [];
  const groupRanges = [];
  let usesTranslation = false;

  function keyFor(text) {
    const key = sourceToKey[text];
    if (!key) missing.add(text);
    return key;
  }

  function replacementFor(node, category, unit, parents) {
    const key = keyFor(unit.text);
    if (!key) return;
    usesTranslation = true;
    const call = callText(key, unit.expressions);
    let replacement = call;
    if (isJsxAttributeInitializer(parents, node)) replacement = `{${call}}`;
    if (category === "jsx-text-fragment") {
      const raw = node.getText(sourceFile);
      const leading = /^\s/.test(raw) ? " " : "";
      const trailing = /\s$/.test(raw) ? " " : "";
      replacement = `${leading}{${call}}${trailing}`;
    }
    if (category === "jsx-group") replacement = `{${call}}`;
    edits.push({ start: node.getStart(sourceFile), end: node.getEnd(), text: replacement });
  }

  function collectGroups(node) {
    if (ts.isJsxElement(node) || ts.isJsxFragment(node)) {
      const children = node.children;
      let index = 0;
      while (index < children.length) {
        let end = index;
        while (end < children.length) {
          const child = children[end];
          if (ts.isJsxText(child) || isGroupableExpression(child, sourceFile)) end += 1;
          else break;
        }
        if (end > index) {
          const group = children.slice(index, end);
          let text = "";
          const expressions = [];
          for (const child of group) {
            if (ts.isJsxText(child)) {
              text += child.getText(sourceFile);
            } else {
              const key = `p${expressions.length}`;
              text += `{{${key}}}`;
              expressions.push({ key, expression: child.expression.getText(sourceFile) });
            }
          }
          const normalized = normalizeText(text);
          if (hasHan(normalized)) {
            const startNode = group[0];
            const endNode = group[group.length - 1];
            const key = keyFor(normalized);
            if (key) {
              usesTranslation = true;
              const start = startNode.getStart(sourceFile);
              const end = endNode.getEnd();
              groupRanges.push({ start, end });
              const leading = /^\s/.test(text) ? " " : "";
              const trailing = /\s$/.test(text) ? " " : "";
              edits.push({ start, end, text: `${leading}{${callText(key, expressions)}}${trailing}` });
            }
          }
          index = end;
        } else {
          index += 1;
        }
      }
    }
    ts.forEachChild(node, collectGroups);
  }

  collectGroups(sourceFile);

  function covered(node) {
    const start = node.getStart(sourceFile);
    return groupRanges.some((range) => start >= range.start && start < range.end);
  }

  function visit(node, parents) {
    if (covered(node)) return;
    if (ts.isJsxElement(node) || ts.isJsxFragment(node)) {
      const attributes = ts.isJsxElement(node) ? node.openingElement.attributes : undefined;
      if (attributes) for (const property of attributes.properties) visit(property, [...parents, node]);
      for (const child of node.children) visit(child, [...parents, node]);
      return;
    }
    if (ts.isJsxSelfClosingElement(node)) {
      for (const property of node.attributes.properties) visit(property, [...parents, node]);
      return;
    }
    if (ts.isJsxAttribute(node)) {
      if (node.initializer) visit(node.initializer, [...parents, node]);
      return;
    }
    if (ts.isJsxText(node)) {
      const text = normalizeText(node.getText(sourceFile));
      if (hasHan(text)) replacementFor(node, "jsx-text-fragment", jsxTextUnit(text), parents);
      return;
    }
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      if (!isModuleSpecifier(parents) && !isPropertyName(parents, node) && hasHan(node.text)) {
        replacementFor(node, isJsxAttributeInitializer(parents, node) ? "jsx-attribute" : "string", stringUnit(node), parents);
      }
      return;
    }
    if (ts.isTemplateExpression(node)) {
      const unit = templateUnit(node, sourceFile);
      if (hasHan(unit.text)) {
        replacementFor(node, isJsxAttributeInitializer(parents, node) ? "jsx-attribute-template" : "template", unit, parents);
      } else {
        for (const span of node.templateSpans) visit(span.expression, [...parents, node]);
      }
      return;
    }
    ts.forEachChild(node, (child) => visit(child, [...parents, node]));
  }

  visit(sourceFile, []);
  return { sourceText, edits, usesTranslation };
}

function ensureImport(sourceText, edits) {
  if (sourceText.includes(IMPORT_STATEMENT)) return edits;
  const importMatches = [...sourceText.matchAll(/^import\s[^;]*;\s*$/gm)];
  const insertAt = importMatches.length ? importMatches[importMatches.length - 1].index + importMatches[importMatches.length - 1][0].length : 0;
  edits.push({ start: insertAt, end: insertAt, text: `\n${IMPORT_STATEMENT}` });
  return edits;
}

function apply() {
  const sourceToKey = loadJson("web/src/i18n/source-to-key.json");
  const missing = new Set();
  const changedFiles = [];
  for (const file of allSourceFiles()) {
    const result = collectEditsForFile(file, sourceToKey, missing);
    if (!result.edits.length) continue;
    const edits = ensureImport(result.sourceText, result.edits);
    const output = applyEdits(result.sourceText, edits);
    fs.writeFileSync(file, output);
    changedFiles.push(relative(file));
  }
  if (missing.size) {
    fs.writeFileSync(path.join(root, "docs/i18n/missing-translations.txt"), `${[...missing].sort().join("\n")}\n`);
  }
  console.log(JSON.stringify({ changedFiles: changedFiles.length, missing: missing.size }, null, 2));
}

const mode = process.argv[2] ?? "collect";
if (mode === "collect") collect();
else if (mode === "apply") apply();
else {
  console.error(`Unknown mode: ${mode}`);
  process.exit(1);
}
