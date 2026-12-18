import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { resolve, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const profiles=JSON.parse(readFileSync(join(root,"packs/behavior_pack/data/food-profiles.json"),"utf8"));
const runtime=readFileSync(join(root,"packs/behavior_pack/scripts/gameplay-runtime.js"),"utf8");
const processing=readFileSync(join(root,"packs/behavior_pack/scripts/core/processing-recipes.mjs"),"utf8");

test("registered edible items use the food service and match canonical nutrition profiles",()=>{
  assert.match(runtime,/import \{ consumeFood \} from "\.\/core\/food-service\.mjs"/);
  assert.match(runtime,/import \{ readStackFreshness, advanceStackFreshness(?:, writeStackFreshness)?(?:, mergeStackFreshness)? \} from "\.\/core\/food-stack-service\.mjs"/);
  assert.match(runtime,/consumeFood\(s,/);
  assert.match(runtime,/readStackFreshness\(event\.itemStack\?\.getLore\?\.\(\)\?\?\[\]\)/);
  const expected=[
    ["raw_meat","raw_meat","protein"],
    ["cooked_meat","cooked_meat","protein"],
    ["grain","grain","grain"],
    ["maize","maize","grain"],
    ["potato","potato","vegetables"],
    ["vegetable","vegetable","vegetables"],
    ["fruit","fruit","fruit"],
    ["milk_bottle","milk","dairy"],
    ["salted_meat","salted_meat","protein"],
    ["smoked_meat","smoked_meat","protein"]
  ];
  for(const [file,id,category] of expected){
    const item=JSON.parse(readFileSync(join(root,"packs/behavior_pack/items",file+".json"),"utf8"));
    const params=item["minecraft:item"].components["tfc:consume_food"];
    const profile=profiles.foods.find(food=>food.id===id);
    assert.ok(profile,"missing profile "+id);
    assert.equal(params.category,category);
    assert.equal(params.nutrition,profile.nutrition[category],id+" nutrition mismatch");
    assert.equal(params.hydration,profile.hydration,id+" hydration mismatch");
  }
});

test("smokehouse output is registered as smoked-preserved food, not merely cooked food",()=>{
  const smoked=profiles.foods.find(food=>food.id==="smoked_meat");
  assert.ok(smoked);
  assert.equal(smoked.preservation,"smoked");
  assert.equal(smoked.cooked,true);
  assert.match(runtime,/"tfc:smoked_meat":0\.03/);
  assert.match(processing,/id:"tfc:smoked_meat",station:"smokehouse"/);
});


test("every edible item is connected to one canonical food profile",()=>{
  const itemDir=join(root,"packs/behavior_pack/items");
  const files=readdirSync(itemDir).filter(name=>name.endsWith(".json"));
  const missing=[];
  const mismatched=[];
  for(const file of files){
    const item=JSON.parse(readFileSync(join(itemDir,file),"utf8"))["minecraft:item"];
    const params=item?.components?.["tfc:consume_food"];
    if(!params)continue;
    const rawProfileId=String(params.itemId??"").replace(/^tfc:/,"");
    const profileId=rawProfileId==="milk_bottle"?"milk":rawProfileId;
    const profile=profiles.foods.find(food=>food.id===profileId);
    if(!profile){missing.push(item.description.identifier);continue;}
    const category=params.category;
    if(!category||params.nutrition!==profile.nutrition?.[category]||params.hydration!==profile.hydration){
      mismatched.push(item.description.identifier);
    }
  }
  assert.deepEqual(missing,[],"edible items without canonical profiles");
  assert.deepEqual(mismatched,[],"food item components differ from canonical nutrition profiles");
});


test("freshly collected milk uses freshness-aware delivery and safe failure recovery",()=>{
 const start=runtime.indexOf("const milkDelivery=giveCropOutputs");
 const end=runtime.indexOf('player.sendMessage("§a乳を採取しました。")',start);
 const section=runtime.slice(start,end);
 assert.ok(start>=0&&end>start);
 assert.ok(section.includes("if(milkDelivery!==true)"));
 assert.ok(section.includes("if(milkDelivery===false)"),"only a confirmed rollback may refund the glass bottle");
 assert.ok(section.includes("if(saveAnimal(entity,state))"),"confirmed delivery failure restores the previous production state");
 assert.ok(section.includes('entity.setDynamicProperty("tfc:milk_transaction","")'));
 assert.ok(section.includes("milk delivery rollback uncertain; glass bottle refund withheld"));
 assert.ok(section.includes("milk production rollback failed; journal retained to prevent duplicate output"));
});
