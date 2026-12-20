import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const runtime=readFileSync(join(root,"packs/behavior_pack/scripts/gameplay-runtime.js"),"utf8");

test("large vessel stores complete food lore and restores freshness on extraction",()=>{
 assert.match(runtime,/lore:held\.getLore\?\.\(\)\?\?\[\]/);
 assert.match(runtime,/freshness:readStackFreshness\(held\.getLore\?\.\(\)\?\?\[\]\)\.freshness/);
 assert.match(runtime,/writeStackFreshness\(removed\.item\.lore\?\?\[\],removed\.item\.freshness\?\?100,system\.currentTick\)/);
});

test("small vessel stores complete food lore and restores freshness on extraction",()=>{
 assert.match(runtime,/lore:held\.getLore\?\.\(\)\?\?\[\]/);
 assert.match(runtime,/freshness:readStackFreshness\(held\.getLore\?\.\(\)\?\?\[\]\)\.freshness/);
 assert.match(runtime,/writeStackFreshness\(removed\.item\.lore\?\?\[\],removed\.item\.freshness\?\?100,system\.currentTick\)/);
 assert.match(runtime,/stack\.setDynamicProperty\(SMALL_VESSEL_CONTENTS_KEY,JSON\.stringify\(state\)\)/);
});

test("barrel item and finished output retain preservation traits and freshness",()=>{
 assert.match(runtime,/traits:readBarrelTraits\(lore\),freshness:readStackFreshness\(lore\)\.freshness,freshnessTick:now/);
 assert.match(runtime,/writeBarrelTraits\(lore,collected\.output\.traits\)/);
 assert.match(runtime,/writeStackFreshness\(\[\],collected\.output\.freshness,system\.currentTick\)/);
 assert.match(runtime,/writeBarrelTraits\(lore,removed\.item\.traits\)/);\n assert.match(runtime,/writeStackFreshness\(\[\],removed\.item\.freshness,system\.currentTick\)/);
});

test("food freshness is advanced before storage and saved back to container stacks",()=>{
 assert.match(runtime,/tickFoodContainerFreshness\(container,block\.dimension,block\.location,system\.currentTick,\{sealed\}\)/);
 assert.match(runtime,/stack\.setLore\(result\.lore\);container\.setItem\(slot,stack\)/);
});
