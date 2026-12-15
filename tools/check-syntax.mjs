#!/usr/bin/env node
import fs from "node:fs/promises";
import path from "node:path";
import { spawnSync } from "node:child_process";
import vm from "node:vm";
import { extractInlineScripts } from "./html-inline-script-parser.mjs";

const roots = ["packs", "tools", "tests"];
const extensions = new Set([".js", ".mjs", ".cjs"]);
const files = [];
const htmlFiles = [];

async function walk(dir) {
  let entries;
  try {
    entries = await fs.readdir(dir, { withFileTypes: true });
  } catch (error) {
    if (error.code === "ENOENT") return;
    throw error;
  }
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) await walk(full);
    else if (entry.isFile() && extensions.has(path.extname(entry.name))) files.push(full);
    else if (entry.isFile() && path.extname(entry.name) === ".html") htmlFiles.push(full);
  }
}

for (const root of roots) await walk(root);
files.sort();

if (files.length === 0) {
  console.log("No JavaScript files found.");
  process.exit(0);
}

let failed = false;
let inlineScriptsChecked = 0;
for (const file of files) {
  const result = spawnSync(process.execPath, ["--check", file], { encoding: "utf8" });
  if (result.status !== 0) {
    failed = true;
    console.error(result.stderr || result.stdout || `Syntax check failed: ${file}`);
  }
}
for (const file of htmlFiles.sort()) {
  const html = await fs.readFile(file, "utf8");
  const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)];
  for (let index = 0; index < scripts.length; index += 1) {
    const source = scripts[index];
    if (!source.trim()) continue;
    inlineScriptsChecked += 1;
    try {
      new vm.Script(source, { filename: `${path.relative(process.cwd(), file)}#inline-script-${index + 1}` });
    } catch (error) {
      failed = true;
      console.error(error.stack || error.message);
    }
  }
}

console.log(`JavaScript files checked: ${files.length}`);
if (failed) process.exit(1);
console.log(`Inline HTML scripts checked: ${inlineScriptsChecked}`);
console.log("JavaScript syntax checks passed.");
