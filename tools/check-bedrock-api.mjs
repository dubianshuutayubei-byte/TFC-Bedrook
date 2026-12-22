#!/usr/bin/env node
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const bp = path.join(root, "packs/behavior_pack");
const manifest = JSON.parse(await fs.readFile(path.join(bp, "manifest.json"), "utf8"));
const packageJson = JSON.parse(await fs.readFile(path.join(root, "package.json"), "utf8"));
const compatibility = JSON.parse(await fs.readFile(path.join(root, "tools/bedrock-compatibility.json"), "utf8"));
const deps = new Map((manifest.dependencies ?? []).filter((item) => item.module_name).map((item) => [item.module_name, item.version]));
const expectedDeps = new Map(Object.entries(compatibility.scriptApi.dependencies ?? {}));
const errors = [];
const warnings = [];
const scripts = [];
const apiUsage = new Map();

async function walk(directory) {
  for (const entry of await fs.readdir(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) await walk(file);
    else if (entry.isFile() && /\.(mjs|js|cjs)$/.test(entry.name)) scripts.push(file);
  }
}

await walk(path.join(bp, "scripts"));
const importPattern = /\b(?:from\s*|import\s*)["'](@minecraft\/[^"']+)["']/g;
const relativePattern = /\bfrom\s*["'](\.{1,2}\/[^"']+)["']/g;
const apiImportPattern = /import\s+([^\\n]*?)\s+from\s*["'](@minecraft\/[^"']+)["']/g;

for (const file of scripts) {
  const source = await fs.readFile(file, "utf8");
  let match;
  while ((match = apiImportPattern.exec(source))) {
    const [, clause, moduleName] = match;
    const named = clause.match(/\{([\s\S]*?)\}/);
    const symbols = named
      ? named[1].split(",").map((part) => part.trim().split(/\s+as\s+/)[0]).filter(Boolean)
      : [clause.trim().startsWith("*") ? "* namespace import" : "default import"];
    if (!apiUsage.has(moduleName)) apiUsage.set(moduleName, new Set());
    for (const symbol of symbols) apiUsage.get(moduleName).add(symbol);
  }
  while ((match = importPattern.exec(source))) {
    if (!deps.has(match[1])) errors.push(path.relative(root, file) + ": import " + match[1] + " is missing from behavior manifest dependencies");
  }
  while ((match = relativePattern.exec(source))) {
    const target = path.resolve(path.dirname(file), match[1]);
    let found = false;
    for (const candidate of [target, target + ".js", target + ".mjs", path.join(target, "index.js")]) {
      try {
        if ((await fs.stat(candidate)).isFile()) { found = true; break; }
      } catch {}
    }
    if (!found) errors.push(path.relative(root, file) + ": unresolved relative import " + match[1]);
  }
  if (/\b(?:require\s*\(|process\.versions|node:fs|node:child_process)\b/.test(source)) {
    warnings.push(path.relative(root, file) + ": Node-only API pattern found in Bedrock runtime script");
  }
}

for (const [name, expected] of expectedDeps) {
  if (!deps.has(name)) errors.push("manifest dependency missing: " + name);
  else if (deps.get(name) !== expected) errors.push(name + " manifest version " + deps.get(name) + " does not match centralized baseline " + expected);

  const packageVersion = packageJson.devDependencies?.[name];
  if (compatibility.policy.requireManifestAndPackageParity && packageVersion !== expected) {
    errors.push(name + " package.json version " + packageVersion + " does not match centralized baseline " + expected);
  }
}

for (const [name, version] of deps) {
  if (!/^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/.test(String(version))) {
    errors.push("Invalid version for " + name + ": " + version);
  }
  if (compatibility.policy.allowBetaDependencies !== true && /(?:beta|preview|internal)/i.test(String(version))) {
    errors.push(name + " uses a prerelease API dependency while policy forbids beta dependencies: " + version);
  }
}

const expectedEngine = compatibility.target.productVersion;
const actualEngine = manifest.header?.min_engine_version;
if (!Array.isArray(actualEngine) || actualEngine.length !== 3 || actualEngine.some((value) => !Number.isInteger(value) || value < 0)) {
  errors.push("min_engine_version must be [major, minor, patch]");
} else if (actualEngine.join(".") !== expectedEngine.join(".")) {
  errors.push("manifest min_engine_version " + actualEngine.join(".") + " does not match centralized target " + expectedEngine.join("."));
}

console.log("Bedrock runtime scripts inspected:", scripts.length);
console.log("Compatibility target:", compatibility.target.label, "(" + expectedEngine.join(".") + ")");
console.log("Manifest API dependencies:", [...deps].map(([name, version]) => name + "@" + version).join(", "));
console.log("API track:", compatibility.scriptApi.track);
for (const [moduleName, symbols] of [...apiUsage].sort(([a], [b]) => a.localeCompare(b))) {
  console.log("Runtime API imports:", moduleName, "→", [...symbols].sort().join(", "));
}
for (const warning of warnings) console.warn("WARNING:", warning);
for (const error of errors) console.error("ERROR:", error);
if (errors.length) process.exit(1);
console.log("Bedrock API manifest/package compatibility checks passed for the centralized baseline.");
console.log("Note: this checks declared API contract and imports; it does not query Mojang's live API schema or replace in-game validation.");
