import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const runtime=readFileSync(join(root,"packs/behavior_pack/scripts/gameplay-runtime.js"),"utf8");
const profileBlock=runtime.match(/const ANIMAL_PROFILES\\s*=\\s*\\{([\\s\\S]*?)\\n\\};/);
assert.ok(profileBlock,"ANIMAL_PROFILES must exist");
const profileIds=[...profileBlock[1].matchAll(/^\\s*"([^"]+)"\\s*:\\s*\\{/gm)].map(match=>match[1]);

test("animal state scheduler batches custom and native fauna queries",()=>{
 const start=runtime.indexOf('system.runInterval(()=>{for(const dimensionId of ["overworld","nether","the_end"])');
 const end=runtime.indexOf('}},1200);',start);
 assert.ok(start>=0&&end>start,"periodic fauna state scheduler must exist");
 const scheduler=runtime.slice(start,end);
 assert.ok(scheduler.includes('dimension.getEntities({families:["animal"]})'));
 for(const id of ["minecraft:cod","minecraft:salmon","minecraft:tropicalfish","minecraft:pufferfish"]) {
  assert.ok(scheduler.includes('dimension.getEntities({type:"'+id+'"})'),id+" must be included outside the animal family query");
 }
 assert.equal((scheduler.match(/dimension\\.getEntities\\(/g)??[]).length,5,
  "each dimension should use one animal-family query and four native-fish queries, not one query per species");
 assert.ok(scheduler.includes("const seen=new Set()"),"entities returned by overlapping queries must be deduplicated");
 assert.ok(scheduler.includes("const profile=ANIMAL_PROFILES[entity.typeId]"),"only registered fauna should receive animal state ticks");
 assert.ok(!scheduler.includes("Object.keys(ANIMAL_PROFILES)"),"scheduler must not query every entity type separately");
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
