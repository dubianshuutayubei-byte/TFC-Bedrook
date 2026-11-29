#!/usr/bin/env node
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const isWeightedProfile = profile => (profile.replacementGroups ?? []).some(group =>
  (group.with ?? []).length > 1 || (group.with ?? []).some(output => Number(output.weight ?? 1) !== 1)
);

export function compileWeightedOreVeinFeatureChain(profile) {
  if (!profile || !/^[a-z0-9_]+$/.test(profile.id ?? "")) throw new TypeError("profile.id must be a lowercase identifier");
  if (!isWeightedProfile(profile)) throw new TypeError(`profile ${profile.id} does not require weighted output handling`);
  if (!Number.isInteger(profile.size) || profile.size < 1) throw new TypeError(`profile ${profile.id} has invalid size`);
  const groups = profile.replacementGroups ?? [];
  if (!groups.length) throw new TypeError(`profile ${profile.id} has no replacement groups`);
  const features = {};
  const hostFeatureIds = [];
  const occupiedHosts = new Set();

  groups.forEach((group, index) => {
    if (!Array.isArray(group.replace) || group.replace.length === 0) throw new TypeError(`profile ${profile.id} has an empty host list`);
    if (!Array.isArray(group.with) || group.with.length === 0) throw new TypeError(`profile ${profile.id} has no weighted outputs`);
    for (const host of group.replace) {
      if (occupiedHosts.has(host)) throw new TypeError(`profile ${profile.id} has overlapping host replacement groups`);
      occupiedHosts.add(host);
    }
    const weightedBlocks = group.with.map(output => {
      const weight = Number(output.weight ?? 1);
      if (typeof output.block !== "string" || !output.block.includes(":") || !Number.isFinite(weight) || weight <= 0) {
        throw new TypeError(`profile ${profile.id} has an invalid weighted block output`);
      }
      return { block: output.block, weight };
    });
    const hostFeatureName = `ore_vein_${profile.id}_host_${index}_feature`;
    const hostFeatureId = `tfc:${hostFeatureName}`;
    hostFeatureIds.push(hostFeatureId);
    features[`${hostFeatureName}.json`] = {
      format_version: "1.21.40",
      "minecraft:single_block_feature": {
        description: { identifier: hostFeatureId },
        places_block: weightedBlocks,
        may_replace: [...group.replace],
      },
    };
  });

  const aggregateName = `ore_vein_${profile.id}_aggregate_feature`;
  const aggregateId = `tfc:${aggregateName}`;
  features[`${aggregateName}.json`] = {
    format_version: "1.13.0",
    "minecraft:aggregate_feature": {
      description: { identifier: aggregateId },
      features: hostFeatureIds,
    },
  };

  const scatterName = `ore_vein_${profile.id}_scatter_feature`;
  const scatterId = `tfc:${scatterName}`;
  const horizontalRadius = profile.size;
  const verticalRadius = profile.type === "disc"
    ? Math.max(1, Math.ceil(Number(profile.height ?? 1) / 2))
    : profile.size;
  features[`${scatterName}.json`] = {
    format_version: "1.21.20",
    "minecraft:scatter_feature": {
      description: { identifier: scatterId },
      places_feature: aggregateId,
      distribution: {
        // TFC size is used as an initial attempt-count proxy, not exact block-count parity.
        iterations: profile.size,
        x: { distribution: "gaussian", extent: [-horizontalRadius, horizontalRadius] },
        y: { distribution: "gaussian", extent: [-verticalRadius, verticalRadius] },
        z: { distribution: "gaussian", extent: [-horizontalRadius, horizontalRadius] },
      },
    },
  };
  if (profile.project === true) {
    if (!Number.isInteger(profile.minY) || !Number.isInteger(profile.maxY) || profile.minY > profile.maxY) {
      throw new TypeError(`profile ${profile.id} has invalid surface-relative Y bounds`);
    }
    const offsetName = `ore_vein_${profile.id}_surface_offset_feature`;
    const offsetId = `tfc:${offsetName}`;
    const projectName = `ore_vein_${profile.id}_surface_project_feature`;
    features[`${offsetName}.json`] = {
      format_version: "1.21.20",
      "minecraft:scatter_feature": {
        description: { identifier: offsetId },
        places_feature: scatterId,
        distribution: {
          iterations: 1, x: 0,
          y: { distribution: "uniform", extent: [profile.minY, profile.maxY] },
          z: 0,
        },
      },
    };
    features[`${projectName}.json`] = {
      format_version: "1.21.20",
      "minecraft:scatter_feature": {
        description: { identifier: `tfc:${projectName}` },
        places_feature: offsetId,
        project_input_to_floor: true,
        distribution: { iterations: 1, x: 0, y: 0, z: 0 },
      },
    };
  }
  return features;
}

export function buildWeightedOreVeinFeatureFiles(source) {
  const files = {};
  for (const profile of source.veins ?? []) {
    if (profile.type === "pipe" || !isWeightedProfile(profile)) continue;
    try {
      const generated = compileWeightedOreVeinFeatureChain(profile);
      for (const [name, value] of Object.entries(generated)) files[name] = JSON.stringify(value, null, 2) + "\n";
    } catch {
      // Invalid or overlapping weighted host groups are withheld instead of being approximated incorrectly.
    }
  }
  return files;
}

async function main() {
  const checkOnly = process.argv.includes("--check");
  const source = JSON.parse(await readFile(path.join(projectRoot, "packs/behavior_pack/data/ore-vein-profiles-1.21x.json"), "utf8"));
  const files = buildWeightedOreVeinFeatureFiles(source);
  const outputDir = path.join(projectRoot, "packs/behavior_pack/features");
  await mkdir(outputDir, { recursive: true });
  let stale = false;
  for (const [name, content] of Object.entries(files)) {
    const target = path.join(outputDir, name);
    let current = null;
    try { current = await readFile(target, "utf8"); } catch (error) { if (error.code !== "ENOENT") throw error; }
    if (current !== content) {
      stale = true;
      if (!checkOnly) await writeFile(target, content, "utf8");
      else console.error(`Out of date: packs/behavior_pack/features/${name}`);
    }
  }
  if (checkOnly && stale) process.exitCode = 1;
  console.log(`${checkOnly ? "Checked" : "Generated"} ${Object.keys(files).length} weighted-scatter ore feature definitions; geometry remains approximate.`);
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
