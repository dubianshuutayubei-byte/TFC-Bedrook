import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const runtime=readFileSync(new URL("../packs/behavior_pack/scripts/gameplay-runtime.js",import.meta.url),"utf8");

test("ground-forage approximation data is not connected to official fauna runtime",()=>{
 assert.doesNotMatch(runtime,/getFaunaGroundForageProfile|groundForageCandidates|tfc:ground_forage_at/);
});
