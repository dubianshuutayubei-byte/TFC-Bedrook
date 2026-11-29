import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const database=JSON.parse(readFileSync(join(root,"packs/behavior_pack/data/ore-vein-profiles-1.21x.json"),"utf8"));

test("official TFC 1.21.x ore vein database contains the complete 52-file vein directory",()=>{
 assert.equal(database.source.repository,"TerraFirmaCraft/TerraFirmaCraft");
 assert.equal(database.source.branch,"1.21.x");
 assert.equal(database.veins.length,52);
 assert.equal(new Set(database.veins.map(vein=>vein.id)).size,52);
});
test("every TFC ore vein preserves source generation parameters and valid host rocks",()=>{
 const rockIds=new Set(["granite","diorite","gabbro","shale","claystone","limestone","conglomerate","dolomite","chert","chalk","tuff","rhyolite","basalt","andesite","dacite","quartzite","slate","phyllite","schist","gneiss","marble"]);
 for(const vein of database.veins){
  assert.ok(["disc","cluster","pipe","kaolin_disc"].includes(vein.type),vein.id);
  assert.ok(Number.isFinite(vein.rarity)&&vein.rarity>0,vein.id);
  assert.ok(Number.isFinite(vein.density)&&vein.density>=0&&vein.density<=1,vein.id);
  assert.ok(Number.isFinite(vein.minY)&&Number.isFinite(vein.maxY)&&vein.minY<=vein.maxY,vein.id);
  assert.ok(vein.size===null||(Number.isFinite(vein.size)&&vein.size>0),vein.id);
  for(const host of vein.hosts)assert.ok(rockIds.has(host),vein.id+" invalid host "+host);
  if(vein.indicator){assert.ok(Number.isFinite(vein.indicator.depth),vein.id);assert.ok(vein.indicator.blocks.length>0,vein.id);}
 }
});
test("special veins retain their distinct geometry and indicators",()=>{
 const byId=Object.fromEntries(database.veins.map(vein=>[vein.id,vein]));
 assert.equal(byId.diamond.type,"pipe");
 assert.equal(byId.kaolin_disc.type,"kaolin_disc");
 assert.equal(byId.kaolin_disc.indicator.blocks[0],"tfc:plant/blood_lily");
 assert.equal(byId.montane_cassiterite.minY,80);
 assert.equal(byId.montane_cassiterite.maxY,300);
 assert.equal(byId.normal_native_gold.hosts.length,7);
});
