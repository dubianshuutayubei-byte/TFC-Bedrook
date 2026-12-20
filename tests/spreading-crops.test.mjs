import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const read=p=>JSON.parse(readFileSync(join(root,p),"utf8"));
const runtime=readFileSync(join(root,"packs/behavior_pack/scripts/gameplay-runtime.js"),"utf8");

test("pumpkin and melon mature crops can spread up to two fruit blocks",()=>{
 assert.match(runtime,/function trySpreadFruit\(block,profile\)/);
 const spreadStart=runtime.indexOf("function trySpreadFruit(block,profile)");
 const spreadEnd=runtime.indexOf("function removeTwoBlockCropUpperForHarvest",spreadStart);
 const spreadHelper=runtime.slice(spreadStart,spreadEnd);
 const chance=spreadHelper.indexOf("if(Math.random()>=0.2)return");
 const neighborScan=spreadHelper.indexOf("block.dimension.getBlock");
 assert.ok(chance>=0&&neighborScan>chance,"fruit spread probability is checked before neighbor scans");
 assert.match(spreadHelper,/existing>=2\|\|candidates\.length===0/);
 assert.match(runtime,/profile\.spreading&&\(age>=3\|\|nextAge===3\)\)trySpreadFruit\(block,profile\)/);
 assert.equal(read("packs/behavior_pack/data/crops.json").pumpkin.fruitBlock,"tfc:pumpkin_fruit");
 assert.equal(read("packs/behavior_pack/data/crops.json").melon.fruitBlock,"tfc:melon_fruit");
});

test("spreading fruit blocks are registered and return their food produce",()=>{
 for(const [block,item] of [["pumpkin_fruit","pumpkin"],["melon_fruit","melon"]]){
  const def=read("packs/behavior_pack/blocks/"+block+".json")["minecraft:block"];
  assert.equal(def.description.identifier,"tfc:"+block);
  assert.match(runtime,new RegExp('brokenId==="tfc:'+block+'"'));
  assert.match(runtime,new RegExp('spawnBreakDrop\\(player,"tfc:'+item+'",1,event\\.block\\.location\\)'));
 }
});

test("mature fruit spreading is rate-limited by the crop's long tick interval",()=>{
 const block=read("packs/behavior_pack/blocks/crop.json")["minecraft:block"];
 assert.deepEqual(block.components["minecraft:tick"].interval_range,[12000,24000]);
 const start=runtime.indexOf("function cropTick(block)");
 const end=runtime.indexOf("function fireTick(block)",start);
 const tick=runtime.slice(start,end);
 const spread=tick.indexOf("trySpreadFruit(block,profile)");
 assert.ok(spread>tick.indexOf("applyCropTickJournal(block,update)"),"fruit spread only runs after crop state is committed");
 assert.match(tick,/!lifecycle\.expired&&profile\.spreading&&\(age>=3\|\|nextAge===3\)\)trySpreadFruit\(block,profile\)/);
 const helperStart=runtime.indexOf("function trySpreadFruit(block,profile)");
 const helperEnd=runtime.indexOf("function removeTwoBlockCropUpperForHarvest",helperStart);
 const helper=runtime.slice(helperStart,helperEnd);
 const chance=helper.indexOf("if(Math.random()>=0.2)return");
 const neighborScan=helper.indexOf("block.dimension.getBlock");
 assert.ok(chance>=0&&neighborScan>chance,"fruit spread probability must be checked before neighbor scans");
 assert.match(helper,/Math\.random\(\)>=0\.2/);
 assert.match(helper,/existing>=2/);
});

test("fruit and crop break drops fall back to inventory when world item spawning fails",()=>{
 const start=runtime.indexOf("function spawnBreakDrop(player,id,amount,location)");
 const end=runtime.indexOf("function give(p,id,n=1)",start);
 const helper=runtime.slice(start,end);
 assert.ok(start>=0&&end>start);
 assert.match(helper,/player\.dimension\.spawnItem\(new ItemStack\(id,amount\),location\)/);
 assert.match(helper,/const delivered=give\(player,id,amount\)/);
 assert.match(helper,/if\(!delivered\)console\.warn/);
 assert.match(runtime,/spawnBreakDrop\(player,harvestItem,amount,event\.block\.location\)/);
 assert.match(runtime,/spawnBreakDrop\(player,profile\.seed,1,event\.block\.location\)/);
});

test("fruit spreading safely skips unavailable neighbors at chunk boundaries",()=>{
 const start=runtime.indexOf("function trySpreadFruit(block,profile)");
 const end=runtime.indexOf("function removeTwoBlockCropUpperForHarvest",start);
 const helper=runtime.slice(start,end);
 assert.ok(start>=0&&end>start);
 assert.match(helper,/try\{\s*const target=block\.dimension\.getBlock\(location\)/);
 assert.match(helper,/catch\(error\)\{[\s\S]*?continue;/);
 assert.match(helper,/selected\.target\.setType\(fruitBlock\)/);
 assert.match(helper,/crop fruit spread deferred at chunk boundary/);
 assert.match(helper,/const selected=candidates\[Math\.floor\(Math\.random\(\)\*candidates\.length\)\]/);
});
