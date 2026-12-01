import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const runtime = readFileSync(join(root, "packs/behavior_pack/scripts/gameplay-runtime.js"), "utf8");

test("pottery achievement requires successful delivery and failed delivery refunds clay", () => {
  const start = runtime.indexOf("async function shapePottery(player)");
  const end = runtime.indexOf("\nasync function crucibleStation(", start);
  const section = runtime.slice(start, end);
  assert.ok(start >= 0 && end > start);
  const delivery = section.indexOf("if(!give(player,choice.id,1))");
  const unlock = section.indexOf('recordAchievement(player,"first_pottery")');
  assert.ok(delivery >= 0 && unlock > delivery);
  assert.ok(section.includes('give(player,"minecraft:clay_ball",choice.amount)'));
});

test("clay knapping also unlocks pottery only after successful vessel delivery", () => {
  const start = runtime.indexOf("async function knap(player)");
  const end = runtime.indexOf("\nfunction soilKey(", start);
  const section = runtime.slice(start, end);
  const delivery = section.indexOf('if(!give(player,"tfc:clay_vessel",1))');
  const unlock = section.indexOf('recordAchievement(player,"first_pottery")');
  assert.ok(start >= 0 && end > start);
  assert.ok(delivery >= 0 && unlock > delivery);
  assert.ok(section.includes('give(player,"minecraft:clay_ball",4)'));
});

test("stone shard achievement requires successful shard delivery and refunds flint on failure", () => {
  const start = runtime.indexOf("async function knap(player)");
  const end = runtime.indexOf("\nfunction soilKey(", start);
  const section = runtime.slice(start, end);
  assert.ok(start >= 0 && end > start);
  const delivery = section.indexOf('if(!give(player,"tfc:stone_shard",2))');
  const unlock = section.indexOf('recordAchievement(player,"first_stone_shard")');
  assert.ok(delivery >= 0 && unlock > delivery);
  assert.ok(section.includes('give(player,"tfc:flint",1)'));
});

test("copper age achievement requires successful cooled-ingot delivery", () => {
  const start = runtime.indexOf('const coolingMap={"tfc:heated_copper_ingot"');
  const end = runtime.indexOf("\n }", start);
  const section = runtime.slice(start, end);
  const delivery = section.indexOf("if(!give(player,output,1))");
  const unlock = section.indexOf('recordAchievement(player,"first_copper")');
  assert.ok(start >= 0 && end > start);
  assert.ok(delivery >= 0 && unlock > delivery);
  assert.ok(section.includes("give(player,heldNow.typeId,1)"));
});

test("bronze age achievement follows successful mold extraction and output delivery", () => {
  const start = runtime.indexOf('if(response.selection===3){', runtime.indexOf("async function crucibleStation("));
  const end = runtime.indexOf("\n }", start);
  const section = runtime.slice(start, end);
  const extraction = section.indexOf("extractHeldMold(stack,ItemStack,system.currentTick)");
  const delivery = section.indexOf("container.addItem(result.outputStack)");
  const unlock = section.indexOf('recordAchievement(player,"first_bronze")');
  assert.ok(start >= 0 && end > start);
  assert.ok(extraction >= 0 && delivery > extraction && unlock > delivery);
  assert.ok(section.includes('if(!result.ok)'));
});
