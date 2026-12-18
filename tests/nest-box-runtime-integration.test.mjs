import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const runtime=readFileSync(join(root,"packs/behavior_pack/scripts/gameplay-runtime.js"),"utf8");

function sectionBetween(start,end){
 const from=runtime.indexOf(start);
 const to=runtime.indexOf(end,from);
 assert.ok(from>=0,"missing section: "+start);
 assert.ok(to>from,"missing end section: "+end);
 return runtime.slice(from,to);
}

test("nest box block component connects incubation tick and player interaction",()=>{
 assert.match(runtime,/registerCustomComponent\("tfc:nest_box_interaction",\{onPlayerInteract:a=>\{if\(a\.player\)void nestBoxInteract\(a\.player,a\.block\);\},onTick:a=>nestBoxTick\(a\.block\)\}\)/);
 assert.match(runtime,/function nestBoxTick\(block\)/);
 assert.match(runtime,/advanceNestBoxIncubation\(stored,elapsed\)/);
});

test("nest box incubation only hatches fertilized supported bird eggs",()=>{
 const tick=sectionBetween("function nestBoxTick(block){","async function nestBoxInteract(player,block){");
 assert.match(tick,/!egg\.fertilized\|\|!egg\.hatchReady/);
 assert.match(tick,/\["chicken","duck","quail"\]\.includes\(egg\.species\)/);
 assert.match(tick,/spawnEntity\(entityType,hatchLocation\)/);
 assert.match(tick,/createAnimalOffspringState\(\{familiarity:0\},egg\.species,"unknown",day\)/);
});

test("hatchling lifecycle state must persist before the egg is consumed, including retry repair",()=>{
 const tick=sectionBetween("function nestBoxTick(block){","async function nestBoxInteract(player,block){");
 const consume=tick.indexOf("takeNestBoxEgg(state,egg.id)");
 const save=tick.indexOf("saveAnimal(hatchling,newbornState)");
 const repair=tick.indexOf("saveAnimal(hatchling,restoredState)");
 assert.ok(save>=0&&repair>=0&&consume>save&&consume>repair,"new and reused hatchlings must be saved before egg removal");
 assert.match(tick,/if\(!saveAnimal\(hatchling,newbornState\)\)\{try\{hatchling\.remove\(\);\}catch\{\}throw new Error\("hatchling state save failed; hatch deferred"\);\}/);
 assert.match(tick,/try\{hatchling\.triggerEvent\("tfc:spawn_baby"\);\}catch\(error\)\{try\{hatchling\.remove\(\);\}catch\{\}throw new Error\("hatchling juvenile event failed; hatch deferred:/);
 assert.match(tick,/try\{hatchling\.triggerEvent\("tfc:spawn_baby"\);\}catch\(error\)\{throw new Error\("existing hatchling juvenile repair failed; hatch deferred:/);
 assert.match(tick,/const restoredState=animalState\(hatchling\)\?\?createAnimalOffspringState\(\{familiarity:0\},egg\.species,"unknown",day\)/);
 assert.match(tick,/if\(!saveAnimal\(hatchling,restoredState\)\)throw new Error/);
});

test("egg collection reloads authoritative nest state after the asynchronous form closes",()=>{
 const interaction=sectionBetween("async function nestBoxInteract(player,block){","function tickArmadilloScuteProduction");
 const awaited=interaction.indexOf("await form.show(player)");
 const reload=interaction.indexOf("const current=readWorldState",awaited);
 const removal=interaction.indexOf("takeNestBoxEgg(current,available.id)",reload);
 assert.ok(awaited>=0&&reload>awaited&&removal>reload,"must reread after UI await and remove from latest state");
 assert.match(interaction,/find\(egg=>!egg\.fertilized\)/);
 assert.match(interaction,/writeWorldState\(key,next\)/);
});

test("egg laying uses a nearby nest box and commits only when its state update succeeds",()=>{
 const laying=sectionBetween("function layAnimalEgg(entity,state,profile,currentDay){","function runFaunaPredatorPreyInteraction");
 assert.match(laying,/findNearbyNestBox\(entity,4\)/);
 assert.match(laying,/addNestBoxEgg\(stored/);
 assert.match(laying,/nearbyBreedingPair\(nest,entity\.typeId\)/);
 assert.match(laying,/if\(!writeWorldState\(key,next\)\)return state/);
 assert.match(laying,/recordEggLaid\(state,currentDay,eggUseOptions\)/);
});


test("every hatchable bird egg maps to a real juvenile entity with matching lifecycle events",()=>{
 for(const species of ["chicken","duck","quail"]){
  const entity=JSON.parse(readFileSync(join(root,"packs/behavior_pack/entities/"+species+".json"),"utf8"))["minecraft:entity"];
  assert.equal(entity.description.identifier,"tfc:"+species,species+" entity identifier");
  assert.ok(entity.component_groups?.["tfc:juvenile"],species+" juvenile component group");
  assert.deepEqual(entity.events?.["tfc:spawn_baby"]?.add?.component_groups,["tfc:juvenile"],species+" hatch event");
  assert.deepEqual(entity.events?.["tfc:grow_up"]?.remove?.component_groups,["tfc:juvenile"],species+" growth event");
 }
});

test("hatching fails closed when duplicate detection is unavailable and requires a persisted egg marker",()=>{
 const tick=sectionBetween("function nestBoxTick(block){","async function nestBoxInteract(player,block){");
 assert.match(tick,/duplicateCheckAvailable=false/);
 assert.match(tick,/if\(!duplicateCheckAvailable\)continue/);
 assert.match(tick,/hatchling\.setDynamicProperty\("tfc:hatched_egg_id",egg\.id\)/);
 assert.match(tick,/hatchling\.remove\(\)/);
 assert.ok(tick.indexOf("duplicateCheckAvailable=true")<tick.indexOf("if(!duplicateCheckAvailable)continue"));
});

test("egg collection restores the original nest state when item delivery fails",()=>{
 const interaction=sectionBetween("async function nestBoxInteract(player,block){","function tickArmadilloScuteProduction");
 const removal=interaction.indexOf("const next={...current,eggs:result.state.eggs}");
 const commit=interaction.indexOf("if(!writeWorldState(key,next))",removal);
 const spawn=interaction.indexOf('block.dimension.spawnItem(new ItemStack("minecraft:egg",1)',commit);
 const rollback=interaction.indexOf("if(!writeWorldState(key,current))",spawn);
 assert.ok(removal>=0&&commit>removal&&spawn>commit&&rollback>spawn,"failed delivery must restore the pre-removal state");
 assert.match(interaction,/if\(!dropped\)throw new Error\("egg item spawn returned no entity"\)/);
 assert.match(interaction,/nest egg delivery failed:/);
});
