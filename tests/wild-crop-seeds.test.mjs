import test from "node:test";
import { CROP_PROFILES } from "../packs/behavior_pack/scripts/core/crop-profiles.mjs";
import { isWildCropMatureInMonthIndex } from "../packs/behavior_pack/scripts/core/crop-season-cycle-service.mjs";
import { existsSync } from "node:fs";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const runtime=readFileSync(join(root,"packs/behavior_pack/scripts/gameplay-runtime.js"),"utf8");
const ui=readFileSync(join(root,"packs/behavior_pack/scripts/ui/main-menu.js"),"utf8");

test("grass, ferns, water plants and dead bushes can provide crop seeds",()=>{
 assert.match(runtime,/"minecraft:short_grass":\["tfc:barley_seed"/);
 assert.match(runtime,/"minecraft:fern":\["tfc:beet_seed"/);
 assert.ok(runtime.includes('"minecraft:seagrass"'));
 for(const id of ["tfc:rice_seed","tfc:sugarcane_seed","tfc:papyrus_seed"])assert.ok(runtime.includes(id));
 assert.match(runtime,/"minecraft:dead_bush":\["tfc:cassava_seed"/);
 for(const id of ["tfc:tomato_seed","tfc:red_bell_pepper_seed","tfc:yellow_bell_pepper_seed","tfc:alfalfa_seed","tfc:canola_seed","tfc:radish_seed","tfc:green_beans_seed","tfc:jute_seed"])assert.ok(runtime.includes(id));
 assert.match(runtime,/Math\.random\(\)<0\.12/);
 assert.match(runtime,/spawnItem\(new ItemStack\(seed,1\)/);
});

test("seed collection and crop return are described in the field guide",()=>{
 assert.match(ui,/水稲・パピルス・サトウキビの種は水草/);
 assert.match(ui,/通常の成熟作物は収穫時に対応する種が1つ戻ります/);
 assert.ok(ui.includes("赤/黄パプリカは実を摘み取るとピーマンを得られ"));
 assert.ok(ui.includes("株を残して繰り返し収穫できます（種は戻りません）"));
});

test("firepit ash and wild seed drops share one block-break listener",()=>{
 assert.equal((runtime.match(/playerBreakBlock\.subscribe/g)||[]).length,1);
 assert.match(runtime,/brokenId==="tfc:firepit"/);
});

test("all 29 crop seeds have at least one renewable survival acquisition path",()=>{
 const start=runtime.indexOf("const WILD_SEED_DROPS=Object.freeze(");
 const open=runtime.indexOf("{",start);
 const end=runtime.indexOf("\n});",open);
 assert.ok(start>=0&&open>start&&end>open,"wild seed drop table must exist");
 const drops=JSON.parse(runtime.slice(open,end)+"}");
 const wildSeeds=new Set(Object.values(drops).flat());
 const wildBlocks=new Set(["minecraft:seagrass","minecraft:dead_bush","minecraft:short_grass","minecraft:tall_grass","minecraft:fern","minecraft:large_fern","minecraft:tall_seagrass"]);
 assert.deepEqual(Object.keys(drops).sort(),[...wildBlocks].sort(),"wild seed sources must remain explicit vanilla vegetation blocks");
 for(const profile of Object.values(CROP_PROFILES)){
  const seed=profile.seed;
  const recipePath=join(root,"packs/behavior_pack/recipes",seed.replace("tfc:","")+".json");
  const hasRecipe=existsSync(recipePath);
  if(hasRecipe){
   const recipe=JSON.parse(readFileSync(recipePath,"utf8"))["minecraft:recipe_shapeless"];
   assert.equal(recipe?.result?.item,seed,seed+" acquisition recipe must produce its own seed");
  }
  assert.ok(wildSeeds.has(seed)||hasRecipe,seed+" must be obtainable from wild vegetation or a renewable recipe");
 }
 assert.equal(new Set(Object.values(CROP_PROFILES).map(profile=>profile.seed)).size,29);
});

test("wild crop seed availability follows the official June through October maturity window",()=>{
 for(const month of [5,6,7,8,9])assert.equal(isWildCropMatureInMonthIndex(month),true);
 for(const month of [0,1,2,3,4,10,11])assert.equal(isWildCropMatureInMonthIndex(month),false);
 for(const month of [-1,12,1.5,NaN,"5"])assert.equal(isWildCropMatureInMonthIndex(month),false);
 assert.match(runtime,/isWildCropMatureInMonthIndex\(wildCropMonth\)/);
});


test("wild rice placement allows freshwater surfaces through the replaceability guard",()=>{
 const start=runtime.indexOf("function processWildCropChunk(player)");
 const end=runtime.indexOf("let cachedWildCropCalendarDay",start);
 assert.ok(start>=0&&end>start,"wild crop chunk placement routine must exist");
 const section=runtime.slice(start,end);
 assert.match(section,/const isFreshWaterSurface=isFreshWaterBlock\(top\)/);
 assert.match(section,/const plant=isVegetation\?top:isFreshWaterSurface\?top:top\.above\(\)/);
 assert.match(section,/if\(!plant\|\|\(!plant\.isAir&&!replaceableVegetation\.has\(plant\.typeId\)&&!isFreshWaterSurface\)\)continue/);
 assert.match(section,/if\(cropId==="rice"&&!isFreshWaterSurface\)continue/);
 assert.match(section,/if\(isFreshWaterSurface&&cropId!=="rice"\)continue/);
});
