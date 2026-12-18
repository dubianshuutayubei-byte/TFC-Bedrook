import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const readJson = (path) => JSON.parse(readFileSync(join(root, path), "utf8"));
const runtime = readFileSync(join(root, "packs/behavior_pack/scripts/gameplay-runtime.js"), "utf8");
import { OFFICIAL_LIVESTOCK_LIFECYCLE } from "../packs/behavior_pack/scripts/core/official-livestock-lifecycle.mjs";
import { getFaunaDietItems } from "../packs/behavior_pack/scripts/core/fauna-diet-service.mjs";
import { CROP_PROFILES } from "../packs/behavior_pack/scripts/core/crop-profiles.mjs";
import { FRUIT_PLANT_PROFILES } from "../packs/behavior_pack/scripts/core/fruit-plant-profiles.mjs";

test("all 16 TFC freshwater fish support native bucket pickup and aquatic movement", () => {
  const fish = readJson("packs/behavior_pack/data/official-freshwater-fish-profiles-1.21.1-4.2.16.json");
  assert.equal(fish.entries.length, 16);
  const custom = fish.entries;
  assert.equal(custom.length, 16);
  for (const profile of custom) {
    const entity = readJson(`packs/behavior_pack/entities/${profile.id}.json`)[ "minecraft:entity" ];
    const components = entity.components ?? {};
    assert.deepEqual(components["minecraft:bucketable"], {}, profile.id + " must expose native bucket pickup");
    assert.ok(components["minecraft:movement.swim"], profile.id + " must use aquatic movement");
    assert.ok(components["minecraft:navigation.swim"], profile.id + " must use swim navigation");
    assert.equal(components["minecraft:breathable"]?.breathes_water, true, profile.id + " must breathe water");
    const family = components["minecraft:type_family"]?.family ?? [];
    assert.ok(family.includes("tfc_aquatic"), profile.id + " must be in the aquatic family");
  }
  assert.equal(existsSync(join(root, "packs/behavior_pack/entities/salmon.json")), true,
    "TFC salmon custom entity must be present");
});

test("runtime food decay rates exactly match every registered food profile", () => {
  const database = readJson("packs/behavior_pack/data/food-profiles.json");
  const source = runtime.match(/const FOOD_DECAY_PROFILES\s*=\s*\{([\s\S]*?)\};/);
  assert.ok(source, "runtime food decay table is missing");
  const rates = Object.fromEntries(
    [...source[1].matchAll(/"([^"]+)"\s*:\s*([0-9.]+)/g)].map((match) => [match[1], Number(match[2])])
  );
  const itemId = (id) => "tfc:" + (id === "milk" ? "milk_bottle" : id);
  for (const food of database.foods) {
    const id = itemId(food.id);
    assert.equal(rates[id], food.baseDecayPerHour, id + " runtime decay rate must match food profile");
  }
  assert.equal(Object.keys(rates).length, database.foods.length,
    "runtime decay table must not contain untracked food entries");
});

test("every official 1.21.x livestock lifecycle entry resolves to a runtime species profile", () => {
  const lifecycle = readJson("packs/behavior_pack/data/official-animal-lifecycle.json");
  const profileBlock = runtime.match(/const ANIMAL_PROFILES\s*=\s*\{([\s\S]*?)\n\};/);
  assert.ok(profileBlock, "ANIMAL_PROFILES runtime table must exist");
  const runtimeSpecies = new Set(
    profileBlock[1].split("\n").map((line) => line.match(/speciesId"?\s*:\s*"([^"]+)"/)?.[1]).filter(Boolean)
  );
  for (const species of lifecycle.species) {
    assert.ok(runtimeSpecies.has(species.id), species.id + " lifecycle data must resolve to an entity runtime profile");
    assert.ok(OFFICIAL_LIVESTOCK_LIFECYCLE[species.id], species.id + " must have a runtime lifecycle adapter");
  }
});

test("runtime livestock lifecycle values match the official 1.21.x source data", () => {
  const lifecycle = readJson("packs/behavior_pack/data/official-animal-lifecycle.json");
  for (const species of lifecycle.species) {
    const actual = OFFICIAL_LIVESTOCK_LIFECYCLE[species.id];
    assert.equal(actual.adultAgeDays, species.adulthoodDays, species.id + " adulthood");
    for (const key of ["gestationDays", "maxUses"]) {
      if (species[key] !== undefined) assert.equal(actual[key], species[key], species.id + " " + key);
    }
    const childCount = species.childCountDefault ?? species.childCount;
    if (childCount !== undefined) assert.equal(actual.childCount, childCount, species.id + " childCount");
    if (species.childCountMin !== undefined) assert.equal(actual.childCountMin, species.childCountMin, species.id + " childCountMin");
    if (species.childCountMax !== undefined) assert.equal(actual.childCountMax, species.childCountMax, species.id + " childCountMax");
    if (species.product?.kind === "milk" || species.product?.kind === "wool") {
      assert.equal(actual.productCooldownDays, species.product.cooldownDays, species.id + " product cooldown");
    }
    if (species.product?.kind === "egg") {
      assert.equal(actual.eggLayCooldownDays, species.product.cooldownDays, species.id + " egg cooldown");
      assert.equal(actual.hatchDays, species.product.hatchDays, species.id + " hatch duration");
    }
  }
});

test("the 78-species fauna coverage stays explicitly separate from terrain completion", () => {
  const coverage = readJson("packs/behavior_pack/data/fauna-runtime-coverage.json");
  assert.equal(coverage.officialJavaSpeciesCount, 78);
  assert.equal(coverage.runtimeTrackedCount, 78);
  assert.equal(coverage.remainingSpeciesSpecificWork.length, coverage.remainingCount);
  assert.ok(coverage.remainingCount > 0,
    "species scaffolds must not be reported as full species-specific implementation");
  assert.match(coverage.caveat, /in-game testing remains outstanding/i);
});


test("all 81 runtime fauna profiles define feed and grazing arrays with registered custom feed items", () => {
  const profileBlock = runtime.match(/const ANIMAL_PROFILES\s*=\s*\{([\s\S]*?)\n\};/);
  assert.ok(profileBlock, "ANIMAL_PROFILES runtime table must exist");
  const body = profileBlock[1];
  const profileCount = [...body.matchAll(/^\s*"[^"]+"\s*:\s*\{/gm)].length;
  const feedArrays = [...body.matchAll(/["']?feedItems["']?\s*:\s*\[([^\]]*)\]/g)];
  const grazeArrays = [...body.matchAll(/["']?grazeBlocks["']?\s*:\s*\[([^\]]*)\]/g)];
  assert.equal(profileCount, 81, "fauna profile count changed; update this coverage assertion");
  assert.equal(feedArrays.length, profileCount, "every profile must provide feedItems because interaction handlers read it directly");
  assert.equal(grazeArrays.length, profileCount, "every profile must provide grazeBlocks because grazing runtime reads it directly");

  const itemDirectory = join(root, "packs/behavior_pack/items");
  const registeredItems = new Set(
    readdirSync(itemDirectory).filter((name) => name.endsWith(".json"))
      .map((name) => readJson("packs/behavior_pack/items/" + name)["minecraft:item"].description.identifier)
  );
  const customFeedIds = new Set(feedArrays.flatMap((match) =>
    [...match[1].matchAll(/["'](tfc:[a-z0-9_\/]+)["']/g)].map((item) => item[1])
  ));
  assert.ok(customFeedIds.size > 0, "expected custom TFC feed items to be exercised");
  for (const id of customFeedIds) {
    assert.ok(registeredItems.has(id), id + " is referenced by an animal diet but has no registered item definition");
  }
});


test("domestic and tameable fauna diets follow official Java 1.21.1 food-tag categories", () => {
  const audit = readJson("packs/behavior_pack/data/official-animal-food-tags-1.21.1-4.2.16.json");
  assert.equal(audit.source.version, "1.21.1-4.2.16");
  assert.equal(audit.source.tag, "v4.2.16");
  const entityIds = {
    alpaca: "tfc:alpaca", cow: "minecraft:cow", goat: "minecraft:goat",
    horse: "minecraft:horse", donkey: "minecraft:donkey", mule: "minecraft:mule",
    sheep: "minecraft:sheep", musk_ox: "tfc:musk_ox", yak: "tfc:yak",
    chicken: "tfc:chicken", duck: "tfc:duck", quail: "tfc:quail",
    pig: "minecraft:pig", rabbit: "minecraft:rabbit", frog: "minecraft:frog",
    ocelot: "minecraft:ocelot", penguin: "tfc:penguin", leopard_seal: "tfc:leopard_seal",
    bactrian_camel: "tfc:bactrian_camel", dromedary_camel: "tfc:dromedary_camel",
    turtle: "minecraft:turtle", pond_turtle: "tfc:pond_turtle"
  };
  const registered = new Set(readdirSync(join(root, "packs/behavior_pack/items"))
    .filter(name => name.endsWith(".json"))
    .map(name => readJson("packs/behavior_pack/items/" + name)["minecraft:item"].description.identifier));
  for (const diet of audit.diets) {
    for (const species of diet.species) {
      const entityId = entityIds[species];
      assert.ok(entityId, species + " must map to a runtime entity");
      const escaped = entityId.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const line = runtime.split("\n").find(value => value.includes('"' + entityId + '":{'));
      assert.ok(line, entityId + " runtime profile missing");
      const actual = getFaunaDietItems(species);
      assert.deepEqual(actual, diet.bedrockFeedItems, entityId + " runtime diet service must match the official Bedrock equivalents");
      for (const id of actual.filter(value => value.startsWith("tfc:"))) {
        assert.ok(registered.has(id), entityId + " references unregistered item " + id);
      }
      assert.ok(!actual.includes("tfc:spoiled_food"), entityId + " must not accept spoiled food as a TFC diet item");
    }
  }
  const allFood = readJson("packs/behavior_pack/data/food-profiles.json").foods.map(entry => "tfc:" + (entry.id === "milk" ? "milk_bottle" : entry.id)).filter(id => id !== "tfc:spoiled_food");
  for (const id of allFood) assert.ok(getFaunaDietItems("pig").includes(id), "pig must accept registered TFC food from the #c:foods category: " + id);
  const horseDiet = getFaunaDietItems("horse");
  for (const species of ["donkey","mule"]) assert.deepEqual(getFaunaDietItems(species), horseDiet, species + " must inherit the complete horse food tag");
  const turtleDiet = audit.diets.find(diet => diet.species.includes("turtle"));
  assert.deepEqual(turtleDiet.bedrockFeedItems, ["tfc:food/dried_kelp", "tfc:food/dried_seaweed"]);
  assert.ok(!("missingBedrockItems" in turtleDiet), "official turtle feed items must be registered in the Bedrock pack");
  for (const id of turtleDiet.bedrockFeedItems) assert.ok(registered.has(id), id + " must have an item definition");
  for (const entityId of ["minecraft:turtle", "tfc:pond_turtle"]) {
    assert.deepEqual(getFaunaDietItems(entityId === "minecraft:turtle" ? "turtle" : "pond_turtle"), turtleDiet.bedrockFeedItems, entityId + " must accept the official turtle diet");
  }
});

test("real TFC crop and fruit harvests are accepted by every species whose official tags include those food categories",()=>{
 const audit=readJson("packs/behavior_pack/data/official-animal-food-tags-1.21.1-4.2.16.json");
 const food=readJson("packs/behavior_pack/data/food-profiles.json");
 const edible=new Set(food.foods.map(entry=>"tfc:"+entry.id));
 const grains=new Set(["tfc:grain","tfc:barley","tfc:oat","tfc:rye","tfc:rice","tfc:maize"]);
 const vegetableHarvests=[...new Set(Object.values(CROP_PROFILES).map(profile=>profile.harvest))].filter(id=>edible.has(id)&&!grains.has(id));
 const fruitHarvests=[...new Set(Object.values(FRUIT_PLANT_PROFILES).map(profile=>profile.product))];
 for(const diet of audit.diets){
  const speciesDiet=getFaunaDietItems(diet.species[0]);
  if(diet.values.includes("#c:foods/vegetable"))for(const id of vegetableHarvests)assert.ok(speciesDiet.includes(id),diet.species.join(",")+" missing crop vegetable "+id);
  if(diet.values.includes("#c:foods/fruit"))for(const id of fruitHarvests)assert.ok(speciesDiet.includes(id),diet.species.join(",")+" missing fruit harvest "+id);
  if(diet.values.includes("#c:foods"))for(const id of [...vegetableHarvests,...fruitHarvests])assert.ok(speciesDiet.includes(id),diet.species.join(",")+" missing edible harvest "+id);
 }
});

 test("player-harvested shellfish drops start with initialized food freshness",()=>{
  assert.ok(runtime.includes('entity.dimension.spawnItem(createOutputStack("tfc:shellfish",1),entity.location)'));
  assert.ok(runtime.includes('"tfc:shellfish":0.022'));
  assert.ok(runtime.includes("function createOutputStack(id,amount=1)"));
 });
