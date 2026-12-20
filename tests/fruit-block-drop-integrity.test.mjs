import test from "node:test";import assert from "node:assert/strict";import{readFileSync}from"node:fs";
const read=(path)=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
const runtime=read("packs/behavior_pack/scripts/gameplay-runtime.js");
for(const [blockId,itemId,blockFile,itemFile] of [
 ["tfc:pumpkin_fruit","tfc:pumpkin","packs/behavior_pack/blocks/pumpkin_fruit.json","packs/behavior_pack/items/pumpkin.json"],
 ["tfc:melon_fruit","tfc:melon","packs/behavior_pack/blocks/melon_fruit.json","packs/behavior_pack/items/melon.json"]
]){
 test(blockId+" has a registered edible item and break-drop route",()=>{
  const block=JSON.parse(read(blockFile))["minecraft:block"];
  const item=JSON.parse(read(itemFile))["minecraft:item"];
  assert.equal(block.description.identifier,blockId);
  assert.equal(item.description.identifier,itemId);
  assert.equal(item.components["tfc:consume_food"].itemId,itemId);
  assert.match(runtime,/world\.afterEvents\.playerBreakBlock\.subscribe\(event=>\{/);
  assert.ok(runtime.includes('if(brokenId==="'+blockId+'")spawnBreakDrop(player,"'+itemId+'",1,event.block.location);'));
 });
}
test("fruit block drops use inventory-or-world fallback helper",()=>{
 const start=runtime.indexOf("function spawnBreakDrop(");
 assert.notEqual(start,-1);
 const helper=runtime.slice(start,runtime.indexOf("\n}",start)+2);
 assert.match(helper,/player\.dimension\.spawnItem/);
 assert.match(helper,/give\(player,id,amount\)/);
});
