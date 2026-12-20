import test from "node:test";import assert from "node:assert/strict";import{readFileSync}from"node:fs";
const block=JSON.parse(readFileSync(new URL("../packs/behavior_pack/blocks/crop.json",import.meta.url),"utf8"))["minecraft:block"];
const models=JSON.parse(readFileSync(new URL("../packs/resource_pack/models/blocks/crop.geo.json",import.meta.url),"utf8"))["minecraft:geometry"];
const twoBlock=["maize","green_beans","tomato","sugarcane","jute","papyrus"];
test("two-block crops render split lower and upper geometry at mature stages",()=>{
 for(const species of twoBlock)for(const age of [2,3])for(const condition of ["healthy","dead"]){
  const suffix=condition==="dead"?"_dead":"";
  const lowerId="geometry.tfc.crop_"+species+suffix+"_age_"+age;
  const upperId="geometry.tfc.crop_"+species+"_upper"+suffix+"_age_"+age;
  const lower=models.find(m=>m.description.identifier===lowerId),upper=models.find(m=>m.description.identifier===upperId);
  assert.ok(lower,"lower model "+lowerId);assert.ok(upper,"upper model "+upperId);
  for(const cube of lower.bones[0].cubes)assert.ok(cube.size[1]<=8&&cube.origin[1]===0);
  for(const cube of upper.bones[0].cubes)assert.ok(cube.size[1]===7&&cube.origin[1]===0);
  const lo=block.permutations.find(p=>p.condition.includes("tfc:crop_type') == '"+species+"'")&&p.condition.includes("tfc:age') == "+age)&&p.condition.includes("tfc:condition') == '"+condition+"'")&&p.condition.includes("tfc:part') == 'lower'"));
  const up=block.permutations.find(p=>p.condition.includes("tfc:crop_type') == '"+species+"'")&&p.condition.includes("tfc:age') == "+age)&&p.condition.includes("tfc:condition') == '"+condition+"'")&&p.condition.includes("tfc:part') == 'upper'"));
  assert.equal(lo?.components["minecraft:geometry"],lowerId);assert.equal(up?.components["minecraft:geometry"],upperId);
 }
});
test("single-block crops retain their original geometry selectors",()=>{
 const wheat=block.permutations.find(p=>p.condition.includes("tfc:crop_type') == 'wheat'")&&p.condition.includes("tfc:age') == 3")&&p.condition.includes("tfc:condition') == 'healthy'"));
 assert.equal(wheat.components["minecraft:geometry"],"geometry.tfc.crop_wheat_age_3");
});
