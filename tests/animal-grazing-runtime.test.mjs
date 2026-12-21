import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const runtime=readFileSync(join(root,"packs/behavior_pack/scripts/gameplay-runtime.js"),"utf8");

test("TFC fauna do not autonomously consume grass blocks or ground plants",()=>{
 assert.doesNotMatch(runtime,/grazeAnimal|getFaunaForageBlocks|getFaunaGroundForageProfile|forageCandidates|groundForageCandidates/);
 assert.doesNotMatch(runtime,/forage\.setType\(|tfc:grazed_at|tfc:ground_forage_at/);
});

test("TFC fauna do not automatically consume dropped food items",()=>{
 assert.doesNotMatch(runtime,/consumeDroppedAnimalFood|hasFaunaDietItem\(profile\.speciesId,stack\.typeId\)/);
 assert.doesNotMatch(runtime,/getEntities\(\{type:"minecraft:item",location:entity\.location,maxDistance:1\.5\}\)/);
});

test("manual feeding remains available through the animal interaction handler",()=>{
 assert.match(runtime,/feedAnimal\(/);
 assert.match(runtime,/canFeedAnimal\(/);
});
