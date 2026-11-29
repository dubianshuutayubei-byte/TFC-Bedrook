import test from "node:test";
import assert from "node:assert/strict";
import { createOreVeinShape, sampleOreVeinPlacementChance } from "../packs/behavior_pack/scripts/core/ore-vein-geometry.mjs";
import { getOreVeinProfile } from "../packs/behavior_pack/scripts/core/ore-vein-profiles.mjs";

test("TFC 1.21 disc and cluster metaball shapes preserve source count and placement density",()=>{
 const disc=createOreVeinShape("amethyst",()=>0.5);
 assert.equal(disc.type,"disc");
 assert.equal(disc.balls.length,5);
 assert.equal(sampleOreVeinPlacementChance("amethyst",disc,0,0,0),0.2);
 const cluster=createOreVeinShape("normal_native_gold",()=>0.5);
 assert.equal(cluster.balls.length,6);
 assert.equal(sampleOreVeinPlacementChance("normal_native_gold",cluster,0,0,0),0.25);
});
test("TFC 1.21 disc height and kaolin-specific chance rules are enforced",()=>{
 const disc=createOreVeinShape("amethyst",()=>0.5);
 assert.equal(sampleOreVeinPlacementChance("amethyst",disc,0,4,0),0.2*0.4);
 assert.equal(sampleOreVeinPlacementChance("amethyst",disc,0,5,0),0);
 const kaolin=createOreVeinShape("kaolin_disc",()=>0.5);
 assert.equal(sampleOreVeinPlacementChance("kaolin_disc",kaolin,0,6,0),1);
 assert.equal(sampleOreVeinPlacementChance("kaolin_disc",kaolin,0,7,0),0);
});
test("TFC 1.21 pipe parameters include radius, skew, slant and end taper",()=>{
 const profile=getOreVeinProfile("diamond");
 assert.equal(profile.height,60);
 assert.equal(profile.radius,5);
 const pipe=createOreVeinShape("diamond",()=>0.5);
 assert.equal(pipe.sign,1);
 assert.equal(sampleOreVeinPlacementChance("diamond",pipe,0,0,0),0.15);
 assert.equal(sampleOreVeinPlacementChance("diamond",pipe,0,60,0),0);
 assert.equal(sampleOreVeinPlacementChance("diamond",pipe,4.5,0,0),0);
 assert.equal(sampleOreVeinPlacementChance("diamond",pipe,4.5,0,0,1),0.15);
});
test("ore geometry rejects invalid random values and mismatched shapes",()=>{
 assert.throws(()=>createOreVeinShape("amethyst",()=>1),RangeError);
 const disc=createOreVeinShape("amethyst",()=>0.5);
 assert.equal(sampleOreVeinPlacementChance("diamond",disc,0,0,0),0);
});
