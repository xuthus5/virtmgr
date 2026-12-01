#!/usr/bin/env node

import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const root = path.resolve(import.meta.dirname, "..");
const unitsPath = path.join(root, "docs/i18n/translation-units.json");
const chunksDir = "/tmp/i18n-mt";
const myMemoryPath = "/tmp/i18n-mm/translations.json";
const overridesPath = path.join(root, "web/src/i18n/en-overrides.json");
const zhOverridesPath = path.join(root, "web/src/i18n/zh-CN-overrides.json");
const outputDir = path.join(root, "web/src/i18n/locales");

const unitsData = JSON.parse(fs.readFileSync(unitsPath, "utf8"));
const supplementalUnits = [
  { text: "已更新", count: 1, categories: ["supplement"], features: [], files: [] },
  { text: "· Agent 静默", count: 1, categories: ["supplement"], features: [], files: [] },
  { text: "可达", count: 1, categories: ["supplement"], features: [], files: [] },
  { text: "已立即生效。", count: 1, categories: ["supplement"], features: [], files: [] },
  { text: "将在网络启动后生效。", count: 1, categories: ["supplement"], features: [], files: [] },
  { text: "阻塞已解除", count: 1, categories: ["supplement"], features: [], files: [] },
  { text: "重新校验完成", count: 1, categories: ["supplement"], features: [], files: [] },
  { text: "数据库", count: 1, categories: ["supplement"], features: [], files: [] },
  { text: "操作失败", count: 1, categories: ["supplement"], features: [], files: [] },
  { text: "镜像登记失败。", count: 1, categories: ["supplement"], features: [], files: [] },
  { text: "（只读）", count: 1, categories: ["supplement"], features: [], files: [] },
  { text: "，", count: 1, categories: ["supplement"], features: [], files: [] },
  { text: "运行", count: 1, categories: ["supplement"], features: [], files: [] },
];
const knownTexts = new Set(unitsData.units.map((unit) => unit.text));
const units = [...unitsData.units, ...supplementalUnits.filter((unit) => !knownTexts.has(unit.text))];
const overrides = JSON.parse(fs.readFileSync(overridesPath, "utf8"));
const zhOverrides = fs.existsSync(zhOverridesPath) ? JSON.parse(fs.readFileSync(zhOverridesPath, "utf8")) : {};

const translations = new Map();
for (let index = 0; index < 64; index += 1) {
  const file = path.join(chunksDir, `chunk-${index}.json`);
  if (!fs.existsSync(file)) continue;
  const rows = JSON.parse(fs.readFileSync(file, "utf8"));
  for (const row of rows) translations.set(row.text, row.english);
}
if (fs.existsSync(myMemoryPath)) {
  for (const row of JSON.parse(fs.readFileSync(myMemoryPath, "utf8"))) translations.set(row.text, row.english);
}

function featureFor(unit) {
  const features = unit.features ?? [];
  if (features.length === 1) {
    const feature = features[0];
    if (feature !== "app" && feature !== "api" && feature !== "lib" && !feature.startsWith("components/")) return feature;
  }
  return "common";
}

function postProcess(value, preserveEdges = false) {
  const processed = value
    .replace(/\s+/g, " ")
    .replace(/\s+([,.;:!?])/g, "$1")
    .replace(/\bP(\d+)\b/g, "{{p$1}}")
    .trim();
  if (!preserveEdges) return processed;
  return `${/^\s/.test(value) ? " " : ""}${processed}${/\s$/.test(value) ? " " : ""}`;
}

const en = {};
const zhCN = {};
const sourceToKey = {};
const sourceMap = {};
const review = ["source\tenglish\tkey\tfeature\tcount\tcategories"];
const usedKeys = new Set();

for (const unit of units) {
  let english = overrides[unit.text] ?? translations.get(unit.text) ?? "";
  english = postProcess(english, Object.hasOwn(overrides, unit.text));
  if (!english) english = unit.text;
  const feature = featureFor(unit);
  const hash = crypto.createHash("sha1").update(unit.text).digest("hex").slice(0, 8);
  let key = `${feature}.m-${hash}`;
  let suffix = 2;
  while (usedKeys.has(key)) {
    key = `${feature}.m-${hash}-${suffix}`;
    suffix += 1;
  }
  usedKeys.add(key);
  en[key] = english;
  zhCN[key] = zhOverrides[unit.text] ?? unit.text;
  sourceToKey[unit.text] = key;
  sourceMap[key] = {
    source: unit.text,
    english,
    feature,
    count: unit.count,
    categories: unit.categories,
    files: unit.files,
  };
  review.push([unit.text, english, key, feature, unit.count, (unit.categories ?? []).join(",")].join("\t"));
}

fs.mkdirSync(outputDir, { recursive: true });
fs.writeFileSync(path.join(outputDir, "en.json"), `${JSON.stringify(en, null, 2)}\n`);
fs.writeFileSync(path.join(outputDir, "zh-CN.json"), `${JSON.stringify(zhCN, null, 2)}\n`);
fs.writeFileSync(path.join(root, "web/src/i18n/source-to-key.json"), `${JSON.stringify(sourceToKey, null, 2)}\n`);
fs.writeFileSync(path.join(root, "web/src/i18n/source-map.json"), `${JSON.stringify(sourceMap, null, 2)}\n`);
fs.writeFileSync(path.join(root, "docs/i18n/translation-review.tsv"), `${review.join("\n")}\n`);

console.log(JSON.stringify({ units: units.length, translated: translations.size, keys: Object.keys(en).length }, null, 2));
