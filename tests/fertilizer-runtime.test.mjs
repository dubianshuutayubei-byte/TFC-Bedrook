import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const runtime=readFileSync(join(root,"packs/behavior_pack/scripts/gameplay-runtime.js"),"utf8");
const data=JSON.parse(readFileSync(join(root,"packs/behavior_pack/data/fertilizer-profiles.json"),"utf8"));
test("bone meal, compost and wood ash are connected as fertilizers",()=>{
 for(const id of ["minecraft:bone_meal","tfc:compost","tfc:wood_ash"])assert.ok(runtime.includes('"'+id+'"'));
 assert.match(runtime,/applyFertilizer\(soil,fertilizer\.nutrients\)/);
 assert.equal(data.fertilizers.find(x=>x.id==="tfc:wood_ash").nutrients.phosphorus,10);
 assert.equal(data.fertilizers.find(x=>x.id==="tfc:wood_ash").nutrients.potassium,20);
});
test("breaking a firepit produces wood ash",()=>{
 assert.match(runtime,/playerBreakBlock\.subscribe/);
 assert.match(runtime,/brokenId==="tfc:firepit"/);
 assert.match(runtime,/player\.dimension\.spawnItem\(new ItemStack\("tfc:wood_ash",1\)/);
});

test("sylvite powder is a registered potassium fertilizer",()=>{
 assert.ok(runtime.includes('"tfc:powder/sylvite"'));
 assert.match(runtime,/"tfc:powder\/sylvite":\{name:"シルバイト粉末",nutrients:\{potassium:50\}\}/);
 const profile=data.fertilizers.find(x=>x.id==="tfc:powder/sylvite");
 assert.deepEqual(profile.nutrients,{nitrogen:0,phosphorus:0,potassium:50});
 const catalog=JSON.parse(readFileSync(join(root,"packs/behavior_pack/data/item-catalog.json"),"utf8"));
 assert.ok(Object.values(catalog.categories).flat().includes("tfc:powder/sylvite"));
 const item=JSON.parse(readFileSync(join(root,"packs/behavior_pack/items/powder_sylvite.json"),"utf8"));
 assert.equal(item["minecraft:item"].description.identifier,"tfc:powder/sylvite");
});

test("fertilizers can be applied directly to crops and update their supporting soil",()=>{
 const start=runtime.indexOf("async function cropInteractUnlocked(player,clicked){");
 const end=runtime.indexOf("\nasync function cropInteract(player,clicked)",start);
 const section=runtime.slice(start,end);
 assert.ok(start>=0&&end>start);
 assert.match(section,/const fertilizer=FERTILIZER_PROFILES\[held\?\.typeId\]/);
 assert.match(section,/if\(!take\(player,held\.typeId,1\)\)return/);
 assert.match(section,/const nextSoil=applyFertilizer\(soil,fertilizer\.nutrients\)/);
 assert.match(section,/writeWorldState\(soilKey\(soilBlock\),nextSoil\)/);
 assert.match(section,/give\(player,held\.typeId,1\)/);
 assert.match(section,/作物に与えました/);
});
