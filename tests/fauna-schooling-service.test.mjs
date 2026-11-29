import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { FAUNA_SCHOOL_SPECIES, getFaunaSchoolingRange, getFaunaSchoolingVector } from "../packs/behavior_pack/scripts/core/fauna-schooling-service.mjs";

const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const catalog=JSON.parse(readFileSync(resolve(root,"packs/behavior_pack/data/official-freshwater-fish-profiles-1.21.1-4.2.16.json"),"utf8"));
const runtime=readFileSync(resolve(root,"packs/behavior_pack/scripts/gameplay-runtime.js"),"utf8");

test("schooling roster matches the official TFC freshwater fish catalog",()=>{
 const expected=catalog.entries.map(entry=>entry.id).sort();
 assert.deepEqual([...FAUNA_SCHOOL_SPECIES].sort(),expected);
 assert.equal(new Set(FAUNA_SCHOOL_SPECIES).size,FAUNA_SCHOOL_SPECIES.length);
});

test("schooling range is bounded and only applies to listed freshwater fish",()=>{
 const range=getFaunaSchoolingRange("bluegill");
 assert.deepEqual(range,{minimumDistance:2,maximumDistance:10,impulseScale:0.012});
 assert.equal(getFaunaSchoolingRange("orca"),null);
 assert.equal(getFaunaSchoolingRange("unknown_fish"),null);
});

test("schooling vector follows nearby same-species fish in three dimensions",()=>{
 const vector=getFaunaSchoolingVector({x:0,y:4,z:0},[
  {species:"bluegill",location:{x:8,y:4,z:0}},
  {species:"bluegill",location:{x:8,y:6,z:0}},
  {species:"rainbow_trout",location:{x:-8,y:4,z:0}}
 ],{species:"bluegill"});
 assert.ok(vector);
 assert.ok(vector.x>0);
 assert.equal(vector.z,0);
 assert.equal(vector.groupSize,3);
 assert.equal(getFaunaSchoolingVector({x:0,y:0,z:0},[{species:"bluegill",location:{x:1,y:0,z:0}}],{species:"bluegill"}),null);
 assert.equal(getFaunaSchoolingVector({x:0,y:0,z:0},[],{species:"bluegill"}),null);
});

test("gameplay runtime runs schooling alongside social and predator-prey ecology",()=>{
 assert.match(runtime,/function runFaunaSchooling\(entity,profile\)/);
 assert.match(runtime,/runFaunaSocialCohesion\(entity,profile\);runFaunaSchooling\(entity,profile\);runFaunaPredatorPreyInteraction/);
 assert.match(runtime,/tfc:schooling_at/);
});
