#!/usr/bin/env node
import fs from "node:fs/promises";
import path from "node:path";
import { spawnSync } from "node:child_process";

const roots = ["packs", "tools", "tests"];
const extensions = new Set([".js", ".mjs", ".cjs"]);
const files = [];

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
  }
}

for (const root of roots) await walk(root);
files.sort();

if (files.length === 0) {
  console.log("No JavaScript files found.");
  process.exit(0);
}

let failed = false;
for (const file of files) {
  const result = spawnSync(process.execPath, ["--check", file], { encoding: "utf8" });
  if (result.status !== 0) {
    failed = true;
    console.error(result.stderr || result.stdout || `Syntax check failed: ${file}`);
  }
}
console.log(`JavaScript files checked: ${files.length}`);
if (failed) process.exit(1);
console.log("JavaScript syntax checks passed.");
