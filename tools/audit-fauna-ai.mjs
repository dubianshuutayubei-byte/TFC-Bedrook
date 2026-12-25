import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { getFaunaDietItems, getFaunaDietSpecies } from "../packs/behavior_pack/scripts/core/fauna-diet-service.mjs";
import { getFaunaPrey, getFaunaPredators } from "../packs/behavior_pack/scripts/core/fauna-ecology-service.mjs";
import { FAUNA_SOCIAL_SPECIES } from "../packs/behavior_pack/scripts/core/fauna-social-service.mjs";
import { getFaunaGroundForageSpecies } from "../packs/behavior_pack/scripts/core/fauna-ground-forage-service.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const sets = {
  diet: new Set(getFaunaDietSpecies()),
  social: new Set(FAUNA_SOCIAL_SPECIES),
  groundForage: new Set(getFaunaGroundForageSpecies())
};

export function buildFaunaAiAudit(root = ROOT) {
  const read = (path) => JSON.parse(readFileSync(join(root, path), "utf8"));
  const roster = read("packs/behavior_pack/data/fauna-roster.json");
  const coverage = read("packs/behavior_pack/data/fauna-runtime-coverage.json");
  const custom = new Set(coverage.customEntitySpecies);
  const runtime = new Set(coverage.runtimeTrackedSpecies);
  const rosterSpecies = new Set(roster.species.map((entry) => entry.id));
  const species = roster.species.map((entry) => {
    const id = entry.id;
    const entityPath = join(root, "packs/behavior_pack/entities", id + ".json");
    let families = [];
    let behaviorComponents = [];
    let nativeMeleeAttack = false;
    let nativeTargetSpecies = [];
    if (existsSync(entityPath)) {
      const entity = JSON.parse(readFileSync(entityPath, "utf8"))["minecraft:entity"];
      const components = entity?.components ?? {};
      families = components["minecraft:type_family"]?.family ?? [];
      behaviorComponents = Object.keys(components).filter((key) => key.startsWith("minecraft:behavior."));
      nativeMeleeAttack = Boolean(components["minecraft:behavior.melee_attack"]);
      const targetEntries = components["minecraft:behavior.nearest_attackable_target"]?.entity_types ?? [];
      nativeTargetSpecies = [...new Set(targetEntries.flatMap((entry) => {
        const filter = entry?.filters;
        const values = Array.isArray(filter) ? filter : [filter];
        return values.flatMap((value) => {
          const family = value?.value;
          const match = typeof family === "string" ? family.match(/^tfc_fauna_(.+)$/) : null;
          return match ? [match[1]] : [];
        });
      }))].sort();
    }
    const prey = getFaunaPrey(id);
    const nativeScriptTargetOverlap = prey.filter((target) => nativeTargetSpecies.includes(target));
    const scriptOnlyPrey = prey.filter((target) => !nativeTargetSpecies.includes(target));
    const nativeOnlyTargets = nativeTargetSpecies.filter((target) => !prey.includes(target));
    const nativeTargetUnknownSpecies = nativeTargetSpecies.filter((target) => !rosterSpecies.has(target));
    const predators = getFaunaPredators(id);
    const capabilities = [];
    if (runtime.has(id)) capabilities.push("runtime-state");
    if (custom.has(id)) capabilities.push("custom-entity");
    if (sets.diet.has(id)) capabilities.push("diet-data");
    if (prey.length) capabilities.push("predator-diet");
    if (predators.length) capabilities.push("predator-threat");
    if (sets.social.has(id)) capabilities.push("social-cohesion");
    if (sets.groundForage.has(id)) capabilities.push("ground-forage");
    if (families.includes("tfc_aquatic")) capabilities.push("aquatic-family");
    if (families.includes("tfc_predator")) capabilities.push("predator-family");
    return {
      id, group: entry.group, sourceStatus: entry.status,
      runtimeTracked: runtime.has(id), customEntity: custom.has(id),
      dietItemCount: getFaunaDietItems(id).length,
      preySpeciesCount: prey.length, predatorSpeciesCount: predators.length,
      socialCohesion: sets.social.has(id), groundForage: sets.groundForage.has(id),
      entityBehaviorComponentCount: behaviorComponents.length,
      nativeMeleeAttack,
      nativeTargetSpecies,
      nativeTargetSpeciesCount: nativeTargetSpecies.length,
      scriptPredation: prey.length > 0,
      nativeScriptTargetOverlap,
      nativeScriptTargetOverlapCount: nativeScriptTargetOverlap.length,
      scriptOnlyPrey,
      nativeOnlyTargets,
      nativeTargetUnknownSpecies,
      potentialCombatOverlap: nativeMeleeAttack && prey.length > 0,
      capabilities
    };
  });
  const count = (predicate) => species.filter(predicate).length;
  const archetypeGroups = Object.groupBy(species, (entry) => entry.group);
  const archetypes = Object.entries(archetypeGroups).sort(([a], [b]) => a.localeCompare(b)).map(([group, entries]) => ({
    group,
    speciesCount: entries.length,
    dietData: entries.filter((entry) => entry.dietItemCount > 0).length,
    predatorProfiles: entries.filter((entry) => entry.preySpeciesCount > 0).length,
    preyThreatProfiles: entries.filter((entry) => entry.predatorSpeciesCount > 0).length,
    socialCohesion: entries.filter((entry) => entry.socialCohesion).length,
    groundForage: entries.filter((entry) => entry.groundForage).length,
    anySpeciesBehaviorData: entries.filter((entry) => entry.dietItemCount > 0 || entry.preySpeciesCount > 0 || entry.predatorSpeciesCount > 0 || entry.socialCohesion || entry.groundForage).length
  }));
  return {
    sourceVersion: coverage.officialSourceVersion,
    total: species.length,
    archetypes,
    summary: {
      runtimeTracked: count((x) => x.runtimeTracked),
      customEntities: count((x) => x.customEntity),
      dietData: count((x) => x.dietItemCount > 0),
      predatorProfiles: count((x) => x.preySpeciesCount > 0),
      preyThreatProfiles: count((x) => x.predatorSpeciesCount > 0),
      socialCohesion: count((x) => x.socialCohesion),
      groundForage: count((x) => x.groundForage),
      withNativeEntityBehaviors: count((x) => x.entityBehaviorComponentCount > 0),
      nativeMeleeAttack: count((x) => x.nativeMeleeAttack),
      scriptPredation: count((x) => x.scriptPredation),
      potentialCombatOverlap: count((x) => x.potentialCombatOverlap),
      exactNativeScriptTargetOverlap: count((x) => x.nativeScriptTargetOverlapCount > 0),
      nativeScriptTargetPairs: species.reduce((sum, x) => sum + x.nativeScriptTargetOverlapCount, 0),
      scriptOnlyPreyPairs: species.reduce((sum, x) => sum + x.scriptOnlyPrey.length, 0),
      nativeOnlyTargetPairs: species.reduce((sum, x) => sum + x.nativeOnlyTargets.length, 0),
      unknownNativeTargetSpecies: species.reduce((sum, x) => sum + x.nativeTargetUnknownSpecies.length, 0)
    },
    species
  };
}

function main() {
  const audit = buildFaunaAiAudit();
  if (process.argv.includes("--json")) {
    process.stdout.write(JSON.stringify(audit, null, 2) + "\n");
    return;
  }
  process.stdout.write("TFC fauna AI coverage: " + audit.total + " species (" + audit.sourceVersion + ")\n");
  for (const [name, value] of Object.entries(audit.summary)) process.stdout.write(name.padEnd(30) + value + "/" + audit.total + "\n");
  process.stdout.write("\nCoverage by archetype:\n");
  process.stdout.write("group".padEnd(16) + "species".padStart(8) + "diet".padStart(7) + "predator".padStart(11) + "social".padStart(9) + "forage".padStart(9) + "\n");
  for (const row of audit.archetypes) {
    process.stdout.write(row.group.padEnd(16) + String(row.speciesCount).padStart(8) + String(row.dietData).padStart(7) + String(row.predatorProfiles).padStart(11) + String(row.socialCohesion).padStart(9) + String(row.groundForage).padStart(9) + "\n");
  }
  process.stdout.write("\nSpecies without any recorded species-level behavior data:\n");
  const gaps = audit.species.filter((x) => x.dietItemCount === 0 && x.preySpeciesCount === 0 && x.predatorSpeciesCount === 0 && !x.socialCohesion && !x.groundForage);
  process.stdout.write(gaps.map((x) => x.id).join(", ") + "\n");
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) main();
