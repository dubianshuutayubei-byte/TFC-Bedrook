import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const block=JSON.parse(fs.readFileSync("packs/behavior_pack/blocks/wild_crop.json","utf8"))["minecraft:block"];
const cropTypes=block.description.states["tfc:wild_crop_type"];
const states=block.description.states["tfc:wild_crop_state"];
const textureDir="packs/resource_pack/textures/blocks/wild_crops";

test("all wild crop texture variants are generated as valid 16x16 PNGs",()=>{
  assert.equal(cropTypes.length,29);
  assert.deepEqual(states,["immature","mature","dead","harvested"]);
  const hashes=new Set();
  for(const crop of cropTypes)for(const state of states){
    const file=path.join(textureDir,`${crop}_${state}.png`);
    assert.ok(fs.existsSync(file),`missing generated texture ${file}`);
    const png=fs.readFileSync(file);
    assert.deepEqual([...png.subarray(0,8)],[137,80,78,71,13,10,26,10]);
    assert.equal(png.readUInt32BE(16),16,`${file} width`);
    assert.equal(png.readUInt32BE(20),16,`${file} height`);
    assert.equal(png[25],6,`${file} must use RGBA color`);
    hashes.add(crypto.createHash("sha256").update(png).digest("hex"));
  }
  assert.equal(hashes.size,116,"every crop/state variant should have a distinct image");
});

test("generated crop texture files contain no unexpected files",()=>{
  const files=fs.readdirSync(textureDir).filter(name=>name.endsWith(".png"));
  assert.equal(files.length,116);
});
