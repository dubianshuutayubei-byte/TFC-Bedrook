import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const runtime=readFileSync(join(root,"packs/behavior_pack/scripts/gameplay-runtime.js"),"utf8");
const profileBlock=runtime.match(/const ANIMAL_PROFILES\s*=\s*\{([\s\S]*?)\n\};/);
assert.ok(profileBlock,"ANIMAL_PROFILES must exist");
const profileIds=[...profileBlock[1].matchAll(/^\s*"([^"]+)"\s*:\s*\{/gm)].map(match=>match[1]);

test("animal state scheduler scans only loaded fauna near players and deduplicates overlaps",()=>{
 const start=runtime.indexOf('system.runInterval(()=>{const seen=new Set();for(const player of world.getAllPlayers())');
 const end=runtime.indexOf('}},1200);',start);
 assert.ok(start>=0&&end>start,"periodic fauna state scheduler must exist");
 const scheduler=runtime.slice(start,end);
 assert.ok(scheduler.includes('player.dimension.getEntities({location:player.location,maxDistance:96,families:["animal"]})'));
 assert.ok(scheduler.includes('player.dimension.getEntities({location:player.location,maxDistance:96,families:["fish"]})'));
 assert.ok(scheduler.includes('for(const type of ["minecraft:dolphin","minecraft:turtle","minecraft:frog","minecraft:squid"])'));
 assert.equal((scheduler.match(/player\.dimension\.getEntities\(/g)??[]).length,3,
  "state scheduler must use local family queries plus a bounded four-species exception list");
 assert.ok(scheduler.includes("const seen=new Set()"),"overlapping player query areas must be deduplicated");
 assert.ok(scheduler.includes("const profile=ANIMAL_PROFILES[entity.typeId]"),"only registered fauna should receive animal state ticks");
 assert.ok(!scheduler.includes("world.getDimension("),"scheduler must not enumerate every loaded entity in every dimension");
 assert.ok(!scheduler.includes('getEntities({families:["animal"]})'),"global dimension-wide family scans are forbidden");
});
test("every custom TFC fauna runtime entity is included in the animal-family batch",()=>{
 const customIds=profileIds.filter(id=>id.startsWith("tfc:"));
 assert.ok(customIds.length>0);
 for(const id of customIds){
  const entityPath=join(root,"packs/behavior_pack/entities",id.slice(4)+".json");
  const entity=JSON.parse(readFileSync(entityPath,"utf8"))["minecraft:entity"];
  const families=entity.components?.["minecraft:type_family"]?.family??[];
  assert.ok(families.includes("animal"),id+" must be discoverable by the animal-family scheduler");
 }
});

test("native fish adapters are explicitly covered by the scheduler exception list",()=>{
 const nativeFish=["minecraft:cod","minecraft:salmon","minecraft:tropicalfish","minecraft:pufferfish"];
 for(const id of nativeFish)assert.ok(profileIds.includes(id),id+" must have a fauna state profile");
});

test("native aquatic and amphibian fauna are explicitly included even without animal or fish family membership",()=>{
 const native=["minecraft:dolphin","minecraft:turtle","minecraft:frog","minecraft:squid"];
 const start=runtime.indexOf('system.runInterval(()=>{const seen=new Set();for(const player of world.getAllPlayers())');
 const end=runtime.indexOf('}},1200);',start);
 const scheduler=runtime.slice(start,end);
 for(const id of native){
  assert.ok(profileIds.includes(id),id+" must have a state profile");
  assert.ok(scheduler.includes('"'+id+'"'),id+" must be queried by the periodic state scheduler");
 }
 const ecologyStart=runtime.indexOf("function tickNearbyFaunaEcology()");
 const ecologyEnd=runtime.indexOf("\n}",ecologyStart);
 const ecology=runtime.slice(ecologyStart,ecologyEnd);
 for(const id of native)assert.ok(ecology.includes('"'+id+'"'),id+" must enter the shared predator/prey snapshot");
});
