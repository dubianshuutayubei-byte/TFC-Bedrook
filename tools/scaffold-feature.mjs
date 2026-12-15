#!/usr/bin/env node
import { mkdir, readFile, writeFile, access } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const valueAfter = flag => { const index = args.indexOf(flag); return index >= 0 ? args[index + 1] : undefined; };
const name = valueAfter("--name");
const targetRoot = path.resolve(valueAfter("--root") ?? projectRoot);
if (typeof name !== "string" || !/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(name)) {
  console.error("Usage: node tools/scaffold-feature.mjs --name <lower-kebab-case> [--root <directory>]");
  process.exitCode = 2;
} else {
  const pascal = name.split("-").map(part => part[0].toUpperCase() + part.slice(1)).join("");
  const outputs = [
    ["templates/feature/service.mjs.tpl", `packs/behavior_pack/scripts/core/${name}-service.mjs`],
    ["templates/feature/service.test.mjs.tpl", `tests/${name}-service.test.mjs`],
    ["templates/feature/runtime-integration.test.mjs.tpl", `tests/${name}-runtime-integration.test.mjs`],
    ["templates/feature/implementation-checklist.md.tpl", `docs/development/generated/${name}-checklist.md`]
  ];
  try {
    const planned = [];
    for (const [templatePath, relativePath] of outputs) {
      const destination = path.resolve(targetRoot, relativePath);
      if (!destination.startsWith(targetRoot + path.sep)) throw new Error("Unsafe destination path");
      try { await access(destination); throw new Error(`Refusing to overwrite existing file: ${relativePath}`); }
      catch (error) { if (error.code !== "ENOENT") throw error; }
      const template = await readFile(path.join(projectRoot, templatePath), "utf8");
      planned.push({ destination, relativePath, content: template.replaceAll("<feature>", name).replaceAll("<Feature>", pascal) });
    }
    for (const item of planned) {
      await mkdir(path.dirname(item.destination), { recursive: true });
      await writeFile(item.destination, item.content, { flag: "wx" });
    }
    console.log("Created feature scaffold:");
    for (const item of planned) console.log(`- ${item.relativePath}`);
    console.log("Next: replace TODOs, connect existing registries/runtime, then run npm run verify.");
  } catch (error) {
    console.error(`Scaffold failed: ${error.message}`);
    process.exitCode = 1;
  }
}
