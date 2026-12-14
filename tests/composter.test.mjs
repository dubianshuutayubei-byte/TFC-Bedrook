import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { getStationRecipes } from "../packs/behavior_pack/scripts/core/processing-recipes.mjs";
import { FERTILIZER_PROFILES } from "../packs/behavior_pack/scripts/core/fertilizer-profiles.mjs";

const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const read=p=>JSON.parse(readFileSync(join(root,p),"utf8"));

test("compost and composter item/block definitions are registered",()=>{
 const compost=read("packs/behavior_pack/items/compost.json")["minecraft:item"];
 const item=read("packs/behavior_pack/items/composter.json")["minecraft:item"];
 const block=read("packs/behavior_pack/blocks/composter.json")["minecraft:block"];
 const recipe=read("packs/behavior_pack/recipes/composter.json")["minecraft:recipe_shaped"];
 assert.equal(compost.description.identifier,"tfc:compost");
 assert.equal(item.description.identifier,"tfc:composter");
 assert.equal(item.components["minecraft:block_placer"].block,"tfc:composter");
 assert.equal(block.description.identifier,"tfc:composter");
 assert.deepEqual(block.description.states["tfc:stage"].values,{min:0,max:8});
 assert.deepEqual(block.description.states["tfc:type"].values,["normal","ready","rotten"]);
 assert.equal(block.components["tfc:station_ui"].station,"composter");
 assert.deepEqual(block.components["minecraft:tick"].interval_range,[1200,1200]);
 assert.deepEqual(block.components["tfc:composter_tick"],{});
 assert.equal(recipe.result.item,"tfc:composter");
});

test("fertilizer profile module exactly mirrors the documented fertilizer data",()=>{
 const data=read("packs/behavior_pack/data/fertilizer-profiles.json");
 const expected=Object.fromEntries(data.fertilizers.map(({id,name,nutrients})=>[id,{name,nutrients}]));
 assert.deepEqual(FERTILIZER_PROFILES,expected);
 for(const profile of Object.values(FERTILIZER_PROFILES)){
  assert.equal(Object.isFrozen(profile),true);
  assert.equal(Object.isFrozen(profile.nutrients),true);
 }
});

test("composter uses the stateful runtime instead of station recipes",()=>{
 const runtime=readFileSync(join(root,"packs/behavior_pack/scripts/gameplay-runtime.js"),"utf8");
 assert.match(runtime,/import \{ FERTILIZER_PROFILES \} from "\.\/core\/fertilizer-profiles\.mjs"/);
 assert.match(runtime,/const fertilizer=FERTILIZER_PROFILES\[held\?\.typeId\]/);
 assert.match(runtime,/async function composterStation\(player,block\)/);
 assert.match(runtime,/async function station\(player,id,block\)\{\s*if\(id==="composter"\)\{await composterStation\(player,block\);return;\}/);
 assert.match(runtime,/function composterTick\(block\)/);
 assert.match(runtime,/function syncComposterBlockState\(block,state\)/);
 assert.match(runtime,/function composterEnvironment\(block\)/);
 assert.match(runtime,/block\.dimension\.getBiome\(block\.location\)/);
 assert.match(runtime,/if\(next\.ready!==state\.ready\)writeWorldState\(key,next\)/);
 assert.match(runtime,/syncComposterBlockState\(block,result\.state\)/);
 assert.match(runtime,/syncComposterBlockState\(block,createComposterState\(\{lastUpdateTick:now\}\)\)/);
 assert.match(runtime,/if\(id==="composter"\)\{await composterStation\(player,block\);return;\}/);
 assert.match(runtime,/if\(!writeWorldState\(key,state\)\)\{player\.sendMessage\("§cコンポスター状態を保存できませんでした。"/);
 assert.match(runtime,/const currentBlock=block\.dimension\.getBlock\(block\.location\)/);
 assert.match(runtime,/state=readWorldState\(key,null\)\?\?createComposterState\(\{lastUpdateTick:now\}\)/);
 assert.equal(runtime.includes(";\\n  syncComposterBlockState"),false);
 assert.ok(runtime.includes('catch(error){if(!writeWorldState(key,state))console.warn("[TFC-Bedrook] composter output rollback failed:",key);syncComposterBlockState(block,state);player.sendMessage("§c回収に失敗したためコンポスター状態を復元しました。'));
 assert.match(runtime,/withState\("tfc:stage",getComposterStage\(state\)\)/);
 assert.match(runtime,/tfc:composter_tick/);
 assert.match(runtime,/applyFertilizer\(soil,fertilizer\.nutrients\)/);
 assert.deepEqual(getStationRecipes("composter"),[]);
});

test("field guide exposes composting and soil fertility",()=>{
 const ui=readFileSync(join(root,"packs/behavior_pack/scripts/ui/main-menu.js"),"utf8");
 assert.match(ui,/button\("堆肥・土壌肥沃度"\)/);
 assert.match(ui,/約10日かけて堆肥/);
});

test("composter output restores its state when spawnItem does not return an entity",()=>{
 const runtime=readFileSync(join(root,"packs/behavior_pack/scripts/gameplay-runtime.js"),"utf8");
 assert.match(runtime,/const dropped=block\.dimension\.spawnItem\(createOutputStack\(output\.itemId,output\.amount\)/);
 assert.match(runtime,/if\(!dropped\)\{if\(!writeWorldState\(key,state\)\)/);
 assert.match(runtime,/完成品を生成できなかったため、堆肥の状態を復元しました/);
});
test("composter runtime does not report output success before a drop entity exists",()=>{
 const runtime=readFileSync(join(root,"packs/behavior_pack/scripts/gameplay-runtime.js"),"utf8");
 const start=runtime.indexOf("const dropped=block.dimension.spawnItem(createOutputStack(output.itemId,output.amount)");
 const success=runtime.indexOf('player.sendMessage("§a"+(output.itemId==="tfc:compost"',start);
 assert.ok(start>=0&&success>start);
 assert.ok(runtime.indexOf("if(!dropped)",start)<success);
});


test("composter input refund failure is reported instead of claiming success",()=>{
 const runtime=readFileSync(join(root,"packs/behavior_pack/scripts/gameplay-runtime.js"),"utf8");
 assert.match(runtime,/if\(!writeWorldState\(key,result\.state\)\)\{const refunded=give\(player,held\.typeId,1\)/);
 assert.match(runtime,/状態保存に失敗したため素材を返却しました/);
 assert.match(runtime,/状態保存と素材返却に失敗しました/);
});
