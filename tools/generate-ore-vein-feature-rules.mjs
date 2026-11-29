#!/usr/bin/env node
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const GROUP_TAGS = Object.freeze({
  collisional_mountains: "tfc_collisional_mountains_veins",
  montane: "tfc_montane_veins",
  river: "tfc_river_veins",
  kaolin: "tfc_kaolin_veins",
  veins: "tfc_veins",
});
const GROUP_PRIORITY = ["collisional_mountains", "montane", "river", "kaolin", "veins"];

export function compileOreVeinFeatureRule(profile, placesFeature = null) {
  if (!profile || !/^[a-z0-9_]+$/.test(profile.id ?? "")) throw new TypeError("profile.id must be a lowercase identifier");
  if (!Number.isInteger(profile.rarity) || profile.rarity < 1) throw new TypeError(`profile ${profile.id} has invalid rarity`);
  if (!Number.isInteger(profile.minY) || !Number.isInteger(profile.maxY) || profile.minY > profile.maxY) {
    throw new TypeError(`profile ${profile.id} has invalid absolute Y bounds`);
  }
  if (profile.project === true || profile.projectOffset === true) {
    throw new TypeError(`profile ${profile.id} requires surface-relative placement conversion`);
  }
  const groups = profile.placementGroups ?? [];
  const group = GROUP_PRIORITY.find(candidate => groups.includes(candidate));
  if (!group) throw new TypeError(`profile ${profile.id} has no supported placement group`);
  const biomeTag = GROUP_TAGS[group];
  return {
    format_version: "1.13.0",
    "minecraft:feature_rules": {
      description: {
        identifier: `tfc:ore_vein_${profile.id}_rule`,
        places_feature: placesFeature ?? `tfc:ore_vein_${profile.id}_feature`,
      },
      conditions: {
        placement_pass: "underground_pass",
        "minecraft:biome_filter": [
          { test: "has_biome_tag", operator: "==", value: biomeTag },
        ],
      },
      distribution: {
        iterations: 1,
        scatter_chance: { numerator: 1, denominator: profile.rarity },
        x: { distribution: "uniform", extent: [0, 15] },
        // Bedrock Overworld begins at Y=-64; clamp lower Java source bounds without changing the upper bound.
        y: { distribution: "uniform", extent: [Math.max(-64, profile.minY), profile.maxY] },
        z: { distribution: "uniform", extent: [0, 15] },
      },
    },
  };
}

export function buildOreVeinFeatureRuleFiles(source, featureNames = []) {
  const available = new Set(featureNames);
  const files = {};
  for (const profile of source.veins ?? []) {
    const directFeatureFile = `ore_vein_${profile.id}_feature.json`;
    const weightedScatterFile = `ore_vein_${profile.id}_scatter_feature.json`;
    const featureFile = available.has(directFeatureFile)
      ? directFeatureFile
      : available.has(weightedScatterFile) ? weightedScatterFile : null;
    if (!featureFile) continue;
    try {
      const rule = compileOreVeinFeatureRule(profile, `tfc:${featureFile.slice(0, -5)}`);
      files[`ore_vein_${profile.id}_rule.json`] = JSON.stringify(rule, null, 2) + "\n";
    } catch {
      // Surface-projected deposits and unsupported groups remain intentionally unattached.
    }
  }
  return files;
}

async function main() {
  const checkOnly = process.argv.includes("--check");
  const source = JSON.parse(await readFile(path.join(projectRoot, "packs/behavior_pack/data/ore-vein-profiles-1.21x.json"), "utf8"));
  const featureDir = path.join(projectRoot, "packs/behavior_pack/features");
  const featureNames = await readdir(featureDir);
  const files = buildOreVeinFeatureRuleFiles(source, featureNames);
  const outputDir = path.join(projectRoot, "packs/behavior_pack/feature_rules");
  await mkdir(outputDir, { recursive: true });
  let stale = false;
  for (const [name, content] of Object.entries(files)) {
    const target = path.join(outputDir, name);
    let current = null;
    try { current = await readFile(target, "utf8"); } catch (error) { if (error.code !== "ENOENT") throw error; }
    if (current !== content) {
      stale = true;
      if (!checkOnly) await writeFile(target, content, "utf8");
      else console.error(`Out of date: packs/behavior_pack/feature_rules/${name}`);
    }
  }
  if (checkOnly && stale) process.exitCode = 1;
  console.log(`${checkOnly ? "Checked" : "Generated"} ${Object.keys(files).length} ore feature rules. Rules target project biome tags; projected deposits are withheld.`);
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
