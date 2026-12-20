import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const runtime = readFileSync(new URL("../packs/behavior_pack/scripts/gameplay-runtime.js", import.meta.url), "utf8");

test("spreading crop removal checks nearby fruit blocks and preserves fruit owned by another mature crop", () => {
  const start = runtime.indexOf('if(brokenId==="tfc:crop"){');
  const end = runtime.indexOf("\n  }\n  const seeds=", start);
  const section = runtime.slice(start, end);
  assert.ok(section.includes("if(profile?.spreading&&profile.fruitBlock)"));
  assert.ok(section.includes("player.dimension.getBlock(fruitLocation)"));
  assert.ok(section.includes("owner.permutation.getState(\"tfc:crop_type\")===cropType"));
  assert.ok(section.includes("owner.permutation.getState(\"tfc:age\")>=3"));
  assert.ok(section.includes("if(scanComplete&&!hasOtherOwner)fruit.setType(\"minecraft:air\")"));
  assert.ok(section.includes("if(brokenId===\"tfc:pumpkin_fruit\")"));
  assert.ok(section.includes("if(brokenId===\"tfc:melon_fruit\")"));
});

test("pumpkin and melon fruit drops remain independent of parent crop cleanup", () => {
  assert.match(runtime, /if\(brokenId==="tfc:pumpkin_fruit"\)spawnBreakDrop\(player,"tfc:pumpkin",1,event\.block\.location\)/);
  assert.match(runtime, /if\(brokenId==="tfc:melon_fruit"\)spawnBreakDrop\(player,"tfc:melon",1,event\.block\.location\)/);
});
