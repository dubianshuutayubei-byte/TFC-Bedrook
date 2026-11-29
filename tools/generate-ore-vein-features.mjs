#!/usr/bin/env node
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export function compileOreVeinFeature(profile) {
  if (!profile || !/^[a-z0-9_]+$/.test(profile.id ?? "")) throw new TypeError("profile.id must be a lowercase identifier");
  if (!Number.isInteger(profile.size) || profile.size < 1) throw new TypeError(`profile ${profile.id} has no positive integer size`);
  const groups = profile.replacementGroups ?? [];
  if (!groups.length) throw new TypeError(`profile ${profile.id} has no replacement groups`);
  const replaceRules = [];
  for (const group of groups) {
    if (!Array.isArray(group.replace) || group.replace.length === 0) throw new TypeError(`profile ${profile.id} has an empty host replacement list`);
    if (!Array.isArray(group.with) || group.with.length !== 1) throw new TypeError(`profile ${profile.id} requires weighted/multiple-output selection`);
    const output = group.with[0];
    if (Number(output.weight ?? 1) !== 1 || typeof output.block !== "string") throw new TypeError(`profile ${profile.id} has unsupported weighted output`);
    replaceRules.push({ places_block: output.block, may_replace: [...group.replace] });
  }
  return {
    format_version: "1.21.20",
    "minecraft:ore_feature": {
      description: { identifier: `tfc:ore_vein_${profile.id}_feature` },
      // TFC size is used as a transparent first-pass count proxy, not an exact geometry conversion.
      count: profile.size,
      replace_rules: replaceRules,
    },
  };
}

export function compileSurfaceProjectionFeatureFiles(profile, baseFeatureId) {
  if (!profile?.project || !Number.isInteger(profile.minY) || !Number.isInteger(profile.maxY) || profile.minY > profile.maxY) {
    throw new TypeError("surface projection requires project=true and valid relative Y bounds");
  }
  const offsetName = `ore_vein_${profile.id}_surface_offset_feature`;
  const projectName = `ore_vein_${profile.id}_surface_project_feature`;
  const offsetId = `tfc:${offsetName}`;
  return {
    [`${offsetName}.json`]: {
      format_version: "1.21.20",
      "minecraft:scatter_feature": {
        description: { identifier: offsetId },
        places_feature: baseFeatureId,
        distribution: {
          iterations: 1, x: 0,
          y: { distribution: "uniform", extent: [profile.minY, profile.maxY] },
          z: 0,
        },
      },
    },
    [`${projectName}.json`]: {
      format_version: "1.21.20",
      "minecraft:scatter_feature": {
        description: { identifier: `tfc:${projectName}` },
        places_feature: offsetId,
        project_input_to_floor: true,
        distribution: { iterations: 1, x: 0, y: 0, z: 0 },
      },
    },
  };
}

export function buildOreVeinFeatureFiles(source) {
  const files = {};
  for (const profile of source.veins ?? []) {
    if (profile.type === "pipe") continue;
    try {
      const feature = compileOreVeinFeature(profile);
      const featureName = `ore_vein_${profile.id}_feature.json`;
      files[featureName] = JSON.stringify(feature, null, 2) + "\n";
      if (profile.project === true) {
        const wrappers = compileSurfaceProjectionFeatureFiles(profile, `tfc:${featureName.slice(0, -5)}`);
        for (const [name, value] of Object.entries(wrappers)) files[name] = JSON.stringify(value, null, 2) + "\n";
      }
    } catch {
      // Profiles with weighted outputs or special placement semantics are intentionally withheld.
    }
  }
  return files;
}

async function main() {
  const checkOnly = process.argv.includes("--check");
  const sourcePath = path.join(projectRoot, "packs/behavior_pack/data/ore-vein-profiles-1.21x.json");
  const outputDir = path.join(projectRoot, "packs/behavior_pack/features");
  const source = JSON.parse(await readFile(sourcePath, "utf8"));
  const files = buildOreVeinFeatureFiles(source);
  await mkdir(outputDir, { recursive: true });
  let stale = false;
  for (const [name, content] of Object.entries(files)) {
    const target = path.join(outputDir, name);
    let current = null;
    try { current = await readFile(target, "utf8"); } catch (error) { if (error.code !== "ENOENT") throw error; }
    if (current !== content) {
      stale = true;
      if (!checkOnly) await writeFile(target, content, { flag: "w" });
      else console.error(`Out of date: packs/behavior_pack/features/${name}`);
    }
  }
  if (checkOnly && stale) process.exitCode = 1;
  console.log(`${checkOnly ? "Checked" : "Generated"} ${Object.keys(files).length} approximation-only ore feature definitions; placement rules remain unconnected.`);
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
