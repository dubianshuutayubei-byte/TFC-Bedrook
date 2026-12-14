import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const runtime = readFileSync(new URL("../packs/behavior_pack/scripts/gameplay-runtime.js", import.meta.url), "utf8");

test("official shellfish fauna drop one shellfish food item when killed by a player", () => {
  const start = runtime.indexOf("world.afterEvents.entityDie.subscribe(event=>{");
  const end = runtime.indexOf("\n});", start);
  const section = runtime.slice(start, end);
  assert.ok(start >= 0 && end > start, "entity death handler must exist");
  assert.match(section, /const shellfishSpecies=\["tfc:isopod","tfc:lobster","tfc:crayfish","tfc:horseshoe_crab"\]/);
  assert.match(section, /killer\?\.typeId==="minecraft:player"&&shellfishSpecies\.includes\(entity\.typeId\)\)spawnBreakDrop\(killer,"tfc:shellfish",1,entity\.location\)/);
  for (const id of ["tfc:isopod", "tfc:lobster", "tfc:crayfish", "tfc:horseshoe_crab"]) {
    const path = new URL("../packs/behavior_pack/entities/" + id.slice(4) + ".json", import.meta.url);
    const entity = JSON.parse(readFileSync(path, "utf8"));
    assert.equal(entity["minecraft:entity"].description.identifier, id);
  }
});

test("shellfish food is not dropped when an aquatic critter dies without a player killer", () => {
  const start = runtime.indexOf("world.afterEvents.entityDie.subscribe(event=>{");
  const end = runtime.indexOf("\n});", start);
  const section = runtime.slice(start, end);
  assert.ok(start >= 0 && end > start);
  assert.match(section, /killer\?\.typeId==="minecraft:player"&&shellfishSpecies\.includes\(entity\.typeId\)/);
  assert.doesNotMatch(section, /shellfishSpecies\.includes\(entity\.typeId\)\)spawnBreakDrop\(entity/);
});
