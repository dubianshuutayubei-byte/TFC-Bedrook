#!/usr/bin/env node
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const bp = path.join(root, "packs/behavior_pack");
const VALID_PASSES = new Set(["first_pass", "before_underground_pass", "underground_pass", "after_underground_pass", "before_surface_pass", "surface_pass", "after_surface_pass", "before_sky_pass", "sky_pass", "after_sky_pass", "final_pass"]);

async function readJsonDirectory(directory) {
  let names;
  try { names = await fs.readdir(directory, { withFileTypes: true }); }
  catch (error) { if (error.code === "ENOENT") return []; throw error; }
  const result = [];
  for (const entry of names.sort((a,b)=>a.name.localeCompare(b.name))) {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) result.push(...await readJsonDirectory(full));
    else if (entry.isFile() && entry.name.endsWith(".json")) {
      result.push({ path: path.relative(bp, full).replaceAll("\\", "/"), data: JSON.parse(await fs.readFile(full, "utf8")) });
    }
  }
  return result;
}

export function auditWorldgen({ features, rules, blockIds, biomeTags, biomes = [] }) {
  const errors = [];
  const warnings = [];
  const featureIds = new Map();
  const ruleIds = new Map();
  const referencedFeatures = new Set();
  const referencedBiomeTags = new Set();
  const fail = message => errors.push(message);
  const warn = message => warnings.push(message);
  const biomeIds = new Map();
  for (const file of biomes) {
    const name = path.posix.basename(file.path, ".json");
    const biome = file.data["minecraft:biome"];
    if (!biome) { fail(`${file.path}: missing minecraft:biome`); continue; }
    const id = biome.description?.identifier;
    if (typeof id !== "string" || !/^[a-z0-9_.-]+:[a-z0-9_./-]+$/.test(id)) fail(`${file.path}: invalid namespaced biome identifier`);
    else {
      if (id.split(":").at(-1) !== name) fail(`${file.path}: biome identifier ${id} does not match filename`);
      if (biomeIds.has(id)) fail(`duplicate biome identifier ${id}`);
      else biomeIds.set(id, file.path);
    }
    const components = biome.components ?? {};
    const tags = components["minecraft:tags"]?.tags;
    if (!Array.isArray(tags) || tags.some(tag => typeof tag !== "string" || !/^[a-z0-9_.]+$/.test(tag))) {
      fail(`${file.path}: minecraft:tags.tags must be an array of valid tag strings`);
    }
    const replacements = components["minecraft:replace_biomes"]?.replacements;
    if (components["minecraft:replace_biomes"] && (!Array.isArray(replacements) || replacements.length === 0)) {
      fail(`${file.path}: replace_biomes.replacements must be a non-empty array`);
    }
    for (const [index, replacement] of (replacements ?? []).entries()) {
      if (!["minecraft:overworld", "minecraft:nether"].includes(replacement.dimension)) fail(`${file.path}: replacements[${index}] has invalid dimension`);
      if (!Array.isArray(replacement.targets) || replacement.targets.length === 0 || replacement.targets.some(target => typeof target !== "string" || target.includes(":"))) {
        fail(`${file.path}: replacements[${index}] requires unnamespaced targets`);
      } else if (new Set(replacement.targets).size !== replacement.targets.length) fail(`${file.path}: replacements[${index}] has duplicate targets`);
      if (!(replacement.amount > 0 && replacement.amount <= 1)) fail(`${file.path}: replacements[${index}] amount must be in (0, 1]`);
      if (!(replacement.noise_frequency_scale > 0 && replacement.noise_frequency_scale <= 100)) fail(`${file.path}: replacements[${index}] noise_frequency_scale must be in (0, 100]`);
    }
  }

  for (const file of features) {
    const name = path.posix.basename(file.path, ".json");
    const rootKeys = Object.keys(file.data).filter(key => key.startsWith("minecraft:"));
    if (rootKeys.length !== 1) { fail(`${file.path}: expected exactly one feature component`); continue; }
    const kind = rootKeys[0];
    const feature = file.data[kind];
    const id = feature?.description?.identifier;
    if (typeof id !== "string") { fail(`${file.path}: missing feature identifier`); continue; }
    if (id.split(":").at(-1) !== name) fail(`${file.path}: identifier ${id} does not match filename`);
    if (featureIds.has(id)) fail(`duplicate feature identifier ${id}`);
    else featureIds.set(id, file.path);
    if (kind === "minecraft:ore_feature") {
      if (!Number.isInteger(feature.count) || feature.count < 1) fail(`${file.path}: ore count must be a positive integer`);
      if (!Array.isArray(feature.replace_rules) || feature.replace_rules.length === 0) fail(`${file.path}: ore feature requires replace_rules`);
      for (const [index, entry] of (feature.replace_rules ?? []).entries()) {
        if (typeof entry.places_block !== "string") fail(`${file.path}: replace_rules[${index}] missing places_block`);
        else if (entry.places_block.startsWith("tfc:") && !blockIds.has(entry.places_block)) fail(`${file.path}: unknown placed block ${entry.places_block}`);
        if (!Array.isArray(entry.may_replace) || entry.may_replace.length === 0) fail(`${file.path}: replace_rules[${index}] requires may_replace`);
        for (const block of entry.may_replace ?? []) {
          if (typeof block !== "string") fail(`${file.path}: replace_rules[${index}] has a non-string host block`);
          else if (block.startsWith("tfc:") && !blockIds.has(block)) fail(`${file.path}: unknown host block ${block}`);
        }
      }
    }
    if (kind === "minecraft:single_block_feature") {
      const outputs = Array.isArray(feature.places_block) ? feature.places_block : [feature.places_block];
      if (!outputs.length) fail(`${file.path}: single block feature has no places_block outputs`);
      for (const [index, output] of outputs.entries()) {
        const block = typeof output === "string" ? output : output?.block;
        const weight = typeof output === "object" ? output.weight : 1;
        if (typeof block !== "string" || (block.startsWith("tfc:") && !blockIds.has(block))) fail(`${file.path}: invalid or unknown weighted block at places_block[${index}]`);
        if (typeof weight !== "number" || !Number.isFinite(weight) || weight <= 0) fail(`${file.path}: invalid weight at places_block[${index}]`);
      }
      for (const block of feature.may_replace ?? []) {
        if (block.startsWith("tfc:") && !blockIds.has(block)) fail(`${file.path}: unknown single-block host ${block}`);
      }
    }
    const nestedReferences = kind === "minecraft:aggregate_feature"
      ? feature.features
      : kind === "minecraft:scatter_feature" ? [feature.places_feature] : [];
    for (const nestedId of nestedReferences ?? []) {
      if (typeof nestedId !== "string") fail(`${file.path}: invalid nested feature reference`);
      else {
        referencedFeatures.add(nestedId);
        // Resolution is checked after all feature files have been indexed.
      }
    }
  }

  for (const id of referencedFeatures) if (!featureIds.has(id)) fail(`unresolved nested feature reference ${id}`);

  for (const file of rules) {
    const name = path.posix.basename(file.path, ".json");
    const rule = file.data["minecraft:feature_rules"];
    if (!rule) { fail(`${file.path}: missing minecraft:feature_rules`); continue; }
    const description = rule.description ?? {};
    const id = description.identifier;
    const featureId = description.places_feature;
    if (typeof id !== "string") fail(`${file.path}: missing rule identifier`);
    else {
      if (id.split(":").at(-1) !== name) fail(`${file.path}: identifier ${id} does not match filename`);
      if (ruleIds.has(id)) fail(`duplicate feature rule identifier ${id}`);
      else ruleIds.set(id, file.path);
    }
    if (typeof featureId !== "string") fail(`${file.path}: missing places_feature`);
    else {
      referencedFeatures.add(featureId);
      if (!featureIds.has(featureId)) fail(`${file.path}: unresolved feature reference ${featureId}`);
    }
    const conditions = rule.conditions ?? {};
    if (!VALID_PASSES.has(conditions.placement_pass)) fail(`${file.path}: invalid placement_pass ${conditions.placement_pass}`);
    const filters = conditions["minecraft:biome_filter"];
    if (!Array.isArray(filters) || filters.length === 0) fail(`${file.path}: biome_filter must be a non-empty array`);
    for (const filter of filters ?? []) {
      if (filter.test === "has_biome_tag" && typeof filter.value === "string") referencedBiomeTags.add(filter.value);
    }
    const distribution = rule.distribution;
    if (!distribution) { fail(`${file.path}: missing distribution`); continue; }
    if (!Number.isInteger(distribution.iterations) || distribution.iterations < 1) fail(`${file.path}: iterations must be a positive integer`);
    if (distribution.scatter_chance && (!Number.isInteger(distribution.scatter_chance.numerator) || !Number.isInteger(distribution.scatter_chance.denominator) || distribution.scatter_chance.numerator < 1 || distribution.scatter_chance.denominator < distribution.scatter_chance.numerator)) {
      fail(`${file.path}: invalid scatter_chance fraction`);
    }
    for (const axis of ["x", "y", "z"]) {
      const coordinate = distribution[axis];
      if (Number.isInteger(coordinate)) continue;
      if (!coordinate || coordinate.distribution !== "uniform" || !Array.isArray(coordinate.extent) || coordinate.extent.length !== 2 || !coordinate.extent.every(Number.isInteger) || coordinate.extent[0] > coordinate.extent[1]) {
        fail(`${file.path}: invalid ${axis} distribution`);
      }
    }
  }

  for (const tag of referencedBiomeTags) if (!biomeTags.has(tag)) warn(`biome tag is referenced by feature rules but not defined in a custom biome: ${tag}`);
  for (const [id, file] of featureIds) if (!referencedFeatures.has(id)) warn(`feature has no feature rule attachment yet: ${file}`);

  return Object.freeze({
    featureCount: features.length,
    ruleCount: rules.length,
    biomeCount: biomes.length,
    referencedFeatureCount: referencedFeatures.size,
    referencedBiomeTagCount: referencedBiomeTags.size,
    unresolvedBiomeTags: Object.freeze([...referencedBiomeTags].filter(tag => !biomeTags.has(tag)).sort()),
    unattachedFeatures: Object.freeze([...featureIds].filter(([id]) => !referencedFeatures.has(id)).map(([,file])=>file).sort()),
    errors: Object.freeze(errors),
    warnings: Object.freeze(warnings),
  });
}

async function main() {
  const [features, rules, blocks, biomes] = await Promise.all([
    readJsonDirectory(path.join(bp, "features")),
    readJsonDirectory(path.join(bp, "feature_rules")),
    readJsonDirectory(path.join(bp, "blocks")),
    readJsonDirectory(path.join(bp, "biomes")),
  ]);
  const blockIds = new Set(blocks.map(file => file.data["minecraft:block"]?.description?.identifier).filter(Boolean));
  const biomeTags = new Set(biomes.flatMap(file => file.data["minecraft:biome"]?.components?.["minecraft:tags"]?.tags ?? []));
  const report = auditWorldgen({ features, rules, blockIds, biomeTags, biomes });
  console.log(`Worldgen references: ${report.featureCount} features, ${report.ruleCount} rules, ${report.referencedFeatureCount} attached features, ${report.biomeCount} custom biomes.`);
  console.log(`Biome tags: ${report.referencedBiomeTagCount} referenced, ${report.unresolvedBiomeTags.length} not yet declared by custom biomes.`);
  for (const warning of report.warnings) console.warn("WARNING:", warning);
  for (const error of report.errors) console.error("ERROR:", error);
  if (report.errors.length) process.exit(1);
  console.log("Worldgen reference and biome definition audit passed.");
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
