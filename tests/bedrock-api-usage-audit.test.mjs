import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const scriptsRoot = path.join(root, "packs/behavior_pack/scripts");
const contract = fs.readFileSync(path.join(root, "tools/bedrock-api-contract.ts"), "utf8");

function walk(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const target = path.join(directory, entry.name);
    if (entry.isDirectory()) return walk(target);
    return entry.isFile() && /\.(mjs|js|cjs)$/.test(entry.name) ? [target] : [];
  });
}

function namedImports(source, moduleName) {
  const found = new Set();
  const pattern = /import\s+([^\\n]*?)\s+from\s*["']([^"']+)["']/g;
  let match;
  while ((match = pattern.exec(source))) {
    if (match[2] !== moduleName) continue;
    const named = match[1].match(/\{([\s\S]*?)\}/);
    if (!named) continue;
    for (const part of named[1].split(",")) {
      const symbol = part.trim().split(/\s+as\s+/)[0];
      if (symbol) found.add(symbol);
    }
  }
  return found;
}

test("runtime Script API named imports are represented in the TypeScript API contract", () => {
  const runtimeSymbols = new Map();
  for (const file of walk(scriptsRoot)) {
    const source = fs.readFileSync(file, "utf8");
    for (const moduleName of ["@minecraft/server", "@minecraft/server-ui"]) {
      for (const symbol of namedImports(source, moduleName)) {
        if (!runtimeSymbols.has(moduleName)) runtimeSymbols.set(moduleName, new Set());
        runtimeSymbols.get(moduleName).add(symbol);
      }
    }
  }

  assert.ok(runtimeSymbols.size > 0, "expected runtime Script API imports to be discovered");
  for (const [moduleName, symbols] of runtimeSymbols) {
    const contractSymbols = namedImports(contract, moduleName);
    const missing = [...symbols].filter((symbol) => !contractSymbols.has(symbol));
    assert.deepEqual(missing, [], moduleName + " symbols missing from API contract imports");
  }
});
