import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const roster=JSON.parse(readFileSync(join(root,"packs/behavior_pack/data/fauna-roster.json"),"utf8"));
const implemented=JSON.parse(readFileSync(join(root,"packs/behavior_pack/data/fauna.json"),"utf8"));
const coverage=JSON.parse(readFileSync(join(root,"packs/behavior_pack/data/fauna-runtime-coverage.json"),"utf8"));
test("fauna coverage roster contains all 78 official Java 1.21.x fauna species",()=>{
 assert.equal(roster.source.count,78);
 assert.equal(roster.species.length,78);
 assert.equal(new Set(roster.species.map(x=>x.id)).size,78);
 assert.ok(roster.species.some(x=>x.id==="alpaca"));
 assert.ok(roster.species.some(x=>x.id==="octopoteuthis"));
});
test("current Bedrock animal profiles are explicitly distinguished from planned fauna",()=>{
 for(const id of Object.keys(implemented)) assert.ok(roster.species.some(x=>x.id===id),id+" missing from full roster");
 for(const id of ["deer","cow","sheep","chicken"]) assert.ok(["custom_entity_state_adapter","native_entity_state_adapter"].includes(roster.species.find(x=>x.id===id).status));
});
test("runtime coverage distinguishes 78 state-profile species from the 78-species target",()=>{
 assert.equal(coverage.total,78);
 assert.equal(coverage.runtimeTrackedCount,78);
 assert.equal(coverage.runtimeTrackedSpecies.length,78);
 assert.equal(coverage.requiresSpeciesImplementation.length,56);
 for(const id of coverage.runtimeTrackedSpecies)assert.ok(roster.species.some(x=>x.id===id));
 for(const id of coverage.requiresSpeciesImplementation)assert.ok(roster.species.some(x=>x.id===id));
});

test("fauna audit explicitly separates runtime coverage from species-complete behavior",()=>{assert.equal(coverage.runtimeTrackedCount,78);assert.equal(coverage.implementedEntityCount,78);assert.ok(coverage.caveat.includes("custom freshwater-fish Entity definitions now include minecraft:bucketable"));assert.ok(coverage.speciesAudit.freshwater_fish_16.includes("16_custom_bedrock_entities_and_bucketable_components_present"));assert.ok(coverage.caveat.includes("official turtle food-tag items tfc:food/dried_kelp and tfc:food/dried_seaweed are now registered"));assert.ok(coverage.speciesAudit.armadillo.includes("adult_scute_production"));assert.ok(coverage.speciesAudit.bison.includes("hurt_triggered_ram_attack_approximation"));});


test("TFC salmon custom entity is registered and tracked as a species-specific implementation",()=>{
 const salmon=roster.species.find(entry=>entry.id==="salmon");
 assert.equal(salmon.status,"custom_entity_state_adapter");
 assert.ok(salmon.note.includes("tfc:salmon"));
 assert.ok(coverage.customEntitySpecies.includes("salmon"));
 assert.ok(coverage.speciesAudit.freshwater_fish_16.includes("salmon_client_uses_rainbow_trout_archetype_and_shared_atlas_as_temporary_visual_placeholder"));
});
