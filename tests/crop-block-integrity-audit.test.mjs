import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CROP_PROFILES } from "../packs/behavior_pack/scripts/core/crop-profiles.mjs";
const root=new URL("../",import.meta.url);
const block=JSON.parse(readFileSync(new URL("packs/behavior_pack/blocks/crop.json",root),"utf8"))["minecraft:block"];
const runtime=readFileSync(new URL("packs/behavior_pack/scripts/gameplay-runtime.js",root),"utf8");
const geometry=JSON.parse(readFileSync(new URL("packs/resource_pack/models/blocks/crop.geo.json",root),"utf8"))["minecraft:geometry"];
const png=readFileSync(new URL("packs/resource_pack/textures/blocks/crop_species_atlas.png",root));

test("crop visual permutations preserve every original gameplay component",()=>{
 const required=["minecraft:geometry","minecraft:material_instances","minecraft:destructible_by_mining","minecraft:collision_box","minecraft:selection_box","tfc:crop_growth","minecraft:tick","minecraft:display_name","minecraft:liquid_detection"];
 for(const key of required)assert.ok(Object.hasOwn(block.components,key),"missing crop gameplay component: "+key);
 assert.deepEqual(block.description.states["tfc:part"],["lower","upper"]);
 assert.deepEqual(block.description.states["tfc:condition"],["healthy","dead"]);
 assert.deepEqual(block.description.states["tfc:age"],[0,1,2,3]);
 assert.equal(block.components["minecraft:collision_box"],false);
 assert.equal(block.components["minecraft:selection_box"],false);
 assert.ok(block.components["minecraft:liquid_detection"].detection_rules.some(x=>x.liquid_type==="water"&&x.can_contain_liquid===true));
});

test("two-block crop journal commits age and health to both matching segments",()=>{
 const start=runtime.indexOf("function applyCropTickJournal(block,journal){");
 const end=runtime.indexOf("let agricultureTickSampleCounter",start);
 const section=runtime.slice(start,end);
 assert.ok(start>=0&&end>start);
 assert.ok(section.includes('const condition=journal.expired?"dead":"healthy"'));
 assert.ok(section.includes('block.permutation.withState("tfc:condition",condition)'));
 assert.ok(section.includes('upperBlock.permutation.withState("tfc:crop_type",journal.cropType).withState("tfc:part","upper").withState("tfc:condition",condition).withState("tfc:age",journal.age)'));
 assert.ok(section.includes('if(upperBlock.isAir)upperBlock.setType("tfc:crop")'));
});

test("crop atlas is a valid 128x128 RGBA PNG and covers every registered crop species",()=>{
 assert.deepEqual([...png.subarray(0,8)],[137,80,78,71,13,10,26,10]);
 assert.equal(png.readUInt32BE(16),128);
 assert.equal(png.readUInt32BE(20),128);
 assert.equal(png[24],8);
 assert.equal(png[25],6);
 assert.ok(Object.keys(CROP_PROFILES).length>=29);
 assert.equal(geometry.length,Object.keys(CROP_PROFILES).length*8+Object.values(CROP_PROFILES).filter(profile=>profile.twoBlock).length*4);
});
