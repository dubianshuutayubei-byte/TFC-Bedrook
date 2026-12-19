import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const block=JSON.parse(fs.readFileSync("packs/behavior_pack/blocks/wild_crop.json","utf8"))["minecraft:block"];
const cropTypes=block.description.states["tfc:wild_crop_type"];
const states=block.description.states["tfc:wild_crop_state"];
const textureDir="packs/resource_pack/textures/blocks/wild_crops";
const tallCrops=new Set(["green_beans","jute","maize","papyrus","sugarcane","tomato"]);
const variants=crop=>tallCrops.has(crop)?["bottom","top"]:["single"];

test("all wild crop texture variants are generated as valid 16x16 PNGs",()=>{
  assert.equal(cropTypes.length,29);
  assert.deepEqual(states,["immature","mature","dead","harvested"]);
  const hashes=new Set();
  for(const crop of cropTypes)for(const state of states)for(const part of variants(crop)){
    const suffix=part==="single"?"":`_${part}`;
    const file=path.join(textureDir,`${crop}_${state}${suffix}.png`);
    assert.ok(fs.existsSync(file),`missing generated texture ${file}`);
    const png=fs.readFileSync(file);
    assert.deepEqual([...png.subarray(0,8)],[137,80,78,71,13,10,26,10]);
    assert.equal(png.readUInt32BE(16),16,`${file} width`);
    assert.equal(png.readUInt32BE(20),16,`${file} height`);
    assert.equal(png[25],6,`${file} must use RGBA color`);
    hashes.add(crypto.createHash("sha256").update(png).digest("hex"));
  }
  assert.equal(hashes.size,140,"every crop/state/part variant should have a distinct image");
});

test("generated crop texture files contain no unexpected files",()=>{
  const files=fs.readdirSync(textureDir).filter(name=>name.endsWith(".png"));
  assert.equal(files.length,140);
});

test("every crop state has exactly one block permutation and a matching atlas texture",()=>{
  const atlas=JSON.parse(fs.readFileSync("packs/resource_pack/textures/terrain_texture.json","utf8"));
  const permutations=block.permutations??[];
  const expected=[];
  for(const crop of cropTypes)for(const state of states)for(const part of variants(crop)){
    const suffix=part==="single"?"":`_${part}`;
    const key=part==="single"?`tfc_wild_${crop}_${state}`:`tfc_wild_${crop}_${state}_${part}`;
    const condition=`q.block_state('tfc:wild_crop_type') == '${crop}' && q.block_state('tfc:wild_crop_state') == '${state}' && q.block_state('tfc:wild_crop_part') == '${part}'`;
    expected.push({key,condition,path:`textures/blocks/wild_crops/${crop}_${state}${suffix}`});
  }
  assert.equal(permutations.length,expected.length,"each crop/state/part combination needs one permutation");
  assert.equal(new Set(permutations.map(entry=>entry.condition)).size,expected.length,"permutation conditions must be unique");
  for(const entry of expected){
    const matches=permutations.filter(permutation=>permutation.condition===entry.condition);
    assert.equal(matches.length,1,`missing or duplicate permutation: ${entry.condition}`);
    assert.equal(matches[0].components["minecraft:material_instances"]["*"].texture,entry.key);
    assert.deepEqual(atlas.texture_data[entry.key],{textures:entry.path},`atlas entry mismatch: ${entry.key}`);
  }
});
