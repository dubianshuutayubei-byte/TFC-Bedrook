#!/usr/bin/env node
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sourcePath = path.join(root, "packs/behavior_pack/data/biome-placement-profiles.json");
const outputDir = path.join(root, "packs/behavior_pack/biomes");

export function compileBiomeDefinition(profile) {
  if (!profile || !/^[a-z0-9_]+$/.test(profile.id ?? "")) throw new TypeError("Invalid biome profile id");
  if (!Array.isArray(profile.tags) || profile.tags.length === 0 || profile.tags.some(tag => typeof tag !== "string" || !/^[a-z0-9_.]+$/.test(tag))) {
    throw new TypeError(`Biome ${profile.id} requires valid tags`);
  }
  if (new Set(profile.tags).size !== profile.tags.length) throw new TypeError(`Biome ${profile.id} has duplicate tags`);
  if (!Array.isArray(profile.targets) || profile.targets.length === 0 || profile.targets.some(target => typeof target !== "string" || target.includes(":"))) {
    throw new TypeError(`Biome ${profile.id} requires unnamespaced replacement targets`);
  }
  if (new Set(profile.targets).size !== profile.targets.length) throw new TypeError(`Biome ${profile.id} has duplicate replacement targets`);
  const forestLikeTargets = new Set(["forest", "birch_forest", "taiga", "windswept_forest", "grove"]);
  if (profile.tags.includes("tfc_small_bush_forest_habitat") && !profile.targets.some(target => forestLikeTargets.has(target))) {
    throw new TypeError(`Biome ${profile.id} uses the small-bush forest tag without a forest-like replacement target`);
  }
  if (!(profile.amount > 0 && profile.amount <= 1)) throw new RangeError(`Biome ${profile.id} amount must be in (0, 1]`);
  if (!(profile.noiseFrequencyScale > 0 && profile.noiseFrequencyScale <= 100)) throw new RangeError(`Biome ${profile.id} noiseFrequencyScale must be in (0, 100]`);
  if (!Number.isFinite(profile.temperature) || !Number.isFinite(profile.downfall)) throw new TypeError(`Biome ${profile.id} requires finite climate values`);
  return {
    format_version: "1.26.60",
    "minecraft:biome": {
      description: { identifier: `tfc:${profile.id}` },
      components: {
        "minecraft:climate": { temperature: profile.temperature, downfall: profile.downfall },
        "minecraft:replace_biomes": {
          replacements: [{
            dimension: "minecraft:overworld",
            targets: [...profile.targets],
            amount: profile.amount,
            noise_frequency_scale: profile.noiseFrequencyScale
          }]
        },
        "minecraft:tags": { tags: [...profile.tags] }
      }
    }
  };
}

export function buildBiomeFiles(source) {
  const files = {};
  const ids = new Set();
  for (const profile of source.profiles ?? []) {
    if (ids.has(profile.id)) throw new TypeError(`Duplicate biome profile ${profile.id}`);
    ids.add(profile.id);
    files[`${profile.id}.json`] = JSON.stringify(compileBiomeDefinition(profile), null, 2) + "\n";
  }
  return files;
}

async function main() {
  const checkOnly = process.argv.includes("--check");
  const source = JSON.parse(await readFile(sourcePath, "utf8"));
  const files = buildBiomeFiles(source);
  await mkdir(outputDir, { recursive: true });
  let stale = false;
  const expected = new Set(Object.keys(files));
  for (const [name, content] of Object.entries(files)) {
    const target = path.join(outputDir, name);
    let current = null;
    try { current = await readFile(target, "utf8"); } catch (error) { if (error.code !== "ENOENT") throw error; }
    if (current !== content) {
      stale = true;
      if (!checkOnly) await writeFile(target, content, "utf8");
      else console.error(`Out of date: packs/behavior_pack/biomes/${name}`);
    }
  }
  const existing = await readdir(outputDir);
  for (const name of existing.filter(name => name.endsWith(".json") && !expected.has(name))) {
    stale = true;
    if (!checkOnly) await (await import("node:fs/promises")).unlink(path.join(outputDir, name));
    else console.error(`Unexpected generated biome: packs/behavior_pack/biomes/${name}`);
  }
  if (checkOnly && stale) process.exitCode = 1;
  console.log(`${checkOnly ? "Checked" : "Generated"} ${Object.keys(files).length} TFC biome definitions.`);
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
