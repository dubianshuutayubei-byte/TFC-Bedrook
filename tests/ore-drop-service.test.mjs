import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { getOreBlockDropMap, getOreBlockDropProfile } from "../packs/behavior_pack/scripts/core/ore-drop-service.mjs";

const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const drops=getOreBlockDropMap();

test("all TFC ore vein replacement blocks resolve to official mining item IDs",()=>{
 assert.ok(Object.keys(drops).length>=250);
 assert.equal(drops["tfc:ore/poor_native_copper/rhyolite"].itemId,"tfc:ore/poor_native_copper");
 assert.equal(drops["tfc:ore/normal_native_copper/rhyolite"].itemId,"tfc:ore/normal_native_copper");
 assert.equal(drops["tfc:ore/rich_native_copper/rhyolite"].itemId,"tfc:ore/rich_native_copper");
 assert.equal(drops["tfc:ore/amethyst/shale"].itemId,"tfc:ore/amethyst");
 assert.equal(drops["tfc:deposit/native_copper/rhyolite"].itemId,"tfc:deposit/native_copper/rhyolite");
 assert.equal(drops["tfc:bituminous_coal"].itemId,"tfc:ore/bituminous_coal");
 assert.equal(drops["tfc:lignite"].itemId,"tfc:ore/lignite");
 assert.equal(drops["tfc:halite"].itemId,"tfc:powder/salt");
 assert.equal(drops["tfc:halite"].maxCount,3);
 assert.equal(getOreBlockDropProfile("tfc:rock/raw/granite"),null);
});

test("all ore and powder drop item IDs have Behavior Pack definitions",()=>{
 const ids=new Set(Object.values(drops).map(x=>x.itemId).filter(id=>id.startsWith("tfc:ore/")||id.startsWith("tfc:powder/")));
 for(const id of ids){
  const slug=id.slice(4).replaceAll("/","_");
  const item=JSON.parse(readFileSync(join(root,"packs/behavior_pack/items",slug+".json"),"utf8"));
  assert.equal(item["minecraft:item"].description.identifier,id);
 }
});

test("runtime spawns mapped ore drops after block breaking",()=>{
 const runtime=readFileSync(join(root,"packs/behavior_pack/scripts/gameplay-runtime.js"),"utf8");
 assert.match(runtime,/import \{ getOreBlockDropMap \} from "\.\/core\/ore-drop-service\.mjs"/);
 assert.match(runtime,/const oreDrop=TFC_ORE_BLOCK_DROPS\[brokenId\]/);
 assert.match(runtime,/new ItemStack\(oreDrop\.itemId,amount\)/);
});
