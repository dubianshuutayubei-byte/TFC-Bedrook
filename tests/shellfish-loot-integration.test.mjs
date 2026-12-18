import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

const root=join(fileURLToPath(new URL(".",import.meta.url)),"..");
const runtime=readFileSync(join(root,"packs/behavior_pack/scripts/gameplay-runtime.js"),"utf8");

test("isopod, lobster and horseshoe crab drop one shellfish only when killed by a player",()=>{
 const start=runtime.indexOf("world.afterEvents.entityDie.subscribe(event=>{");
 const end=runtime.indexOf("\n});",start);
 assert.ok(start>=0&&end>start,"entity death handler exists");
 const handler=runtime.slice(start,end);
 assert.match(handler,/const killer=event\.damageSource\?\.damagingEntity/);
 assert.match(handler,/killer\?\.typeId==="minecraft:player"&&\["tfc:isopod","tfc:lobster","tfc:horseshoe_crab"\]\.includes\(entity\.typeId\)/);
 assert.match(handler,/entity\.dimension\.spawnItem\(createOutputStack\("tfc:shellfish",1\),entity\.location\)/);
 for(const id of ["isopod","lobster","horseshoe_crab"]){
  const entity=JSON.parse(readFileSync(join(root,"packs/behavior_pack/entities/"+id+".json"),"utf8"))["minecraft:entity"];
  assert.equal(entity.description.identifier,"tfc:"+id,id+" entity registration");
  assert.ok(entity.components["minecraft:breathable"]?.breathes_water,id+" aquatic entity breathes water");
 }
 assert.ok(handler.indexOf("shellfish loot drop failed")<handler.indexOf("const drop=getAnimalHideDrop"),"shellfish loot is handled independently of hide loot");
});
