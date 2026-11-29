import test from "node:test";
import assert from "node:assert/strict";
import { createMetalVesselStorageKey } from "../packs/behavior_pack/scripts/core/metal-vessel-key.mjs";

test("creates deterministic dimension-and-block-position keys",()=>{
 assert.equal(createMetalVesselStorageKey("minecraft:overworld",{x:12.9,y:64,z:-4.1},"crucible"),"minecraft:overworld:12,64,-5:crucible");
 assert.equal(createMetalVesselStorageKey("minecraft:the_nether",{x:0,y:32,z:0},"mold"),"minecraft:the_nether:0,32,0:mold");
});
test("separates vessel kinds and dimensions",()=>{
 const a=createMetalVesselStorageKey("minecraft:overworld",{x:1,y:2,z:3},"crucible");
 const b=createMetalVesselStorageKey("minecraft:overworld",{x:1,y:2,z:3},"mold");
 const c=createMetalVesselStorageKey("minecraft:the_nether",{x:1,y:2,z:3},"crucible");
 assert.notEqual(a,b);assert.notEqual(a,c);
});
test("rejects invalid dimensions, kinds and coordinates",()=>{
 assert.throws(()=>createMetalVesselStorageKey("overworld",{x:0,y:0,z:0},"crucible"),/dimension id/);
 assert.throws(()=>createMetalVesselStorageKey("minecraft:overworld",{x:0,y:0,z:0},"barrel"),/kind/);
 assert.throws(()=>createMetalVesselStorageKey("minecraft:overworld",{x:0,y:NaN,z:0},"mold"),/finite/);
 assert.throws(()=>createMetalVesselStorageKey("minecraft:overworld",null,"mold"),/location/);
});
test("rejects keys exceeding the storage limit",()=>{
 assert.throws(()=>createMetalVesselStorageKey("x".repeat(120)+":y",{x:0,y:0,z:0},"mold"),/128 characters/);
});
