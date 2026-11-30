import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const runtime=readFileSync(join(root,"packs/behavior_pack/scripts/gameplay-runtime.js"),"utf8");
function section(name,next){const start=runtime.indexOf("function "+name+"(");const end=runtime.indexOf("function "+next+"(",start);assert.ok(start>=0&&end>start,name+" runtime section missing");return runtime.slice(start,end);}

test("filling a water vessel delivers the filled vessel before consuming the empty vessel",()=>{
 const code=section("fillWaterVessel","drinkWaterVessel");
 assert.ok(code.indexOf("give(player,output,1)")<code.indexOf('take(player,"tfc:fired_vessel",1)'));
 assert.match(code,/if\(!give\(player,output,1\)\)/);
 assert.match(code,/take\(player,output,1\)/);
});

test("drinking water preserves the filled vessel unless the empty vessel can be delivered",()=>{
 const code=section("drinkWaterVessel","mixDough");
 assert.ok(code.indexOf('give(player,"tfc:fired_vessel",1)')<code.indexOf('take(player,"tfc:water_vessel",1)'));
 assert.match(code,/if\(!give\(player,"tfc:fired_vessel",1\)\)/);
 assert.match(code,/hydration state save failed/);
 assert.match(code,/give\(player,"tfc:water_vessel",1\)/);
});

test("dough crafting checks both outputs before consuming either ingredient",()=>{
 const code=section("mixDough","food");
 assert.ok(code.indexOf('give(player,"tfc:dough",1)')<code.indexOf('take(player,"tfc:flour",1)'));
 assert.ok(code.indexOf('give(player,"tfc:fired_vessel",1)')<code.indexOf('take(player,"tfc:flour",1)'));
 assert.match(code,/if\(!give\(player,"tfc:fired_vessel",1\)\)\{take\(player,"tfc:dough",1\)/);
 assert.match(code,/if\(!take\(player,"tfc:water_vessel",1\)\)\{give\(player,"tfc:flour",1\)/);
});

test("animal watering reserves the empty vessel before consuming water",()=>{
 const start=runtime.indexOf('if(held.typeId==="tfc:water_vessel")');
 const end=runtime.indexOf('if(!profile.feedItems.includes',start);
 const code=runtime.slice(start,end);
 assert.ok(code.indexOf('give(player,"tfc:fired_vessel",1)')<code.indexOf('take(player,"tfc:water_vessel",1)'));
 assert.match(code,/if\(!give\(player,"tfc:fired_vessel",1\)\)/);
 assert.match(code,/const waterReturned=give\(player,"tfc:water_vessel",1\),vesselRemoved=take\(player,"tfc:fired_vessel",1\)/);
});
