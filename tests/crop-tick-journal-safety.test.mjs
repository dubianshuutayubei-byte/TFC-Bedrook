import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const runtime=readFileSync(join(root,"packs/behavior_pack/scripts/gameplay-runtime.js"),"utf8");
const extract=(name,next)=>runtime.slice(runtime.indexOf("function "+name+"("),runtime.indexOf("function "+next+"("));

test("crop tick persists its journal before applying world-state and block-state changes",()=>{
  const tick=extract("cropTick","fireTick");
  const save=tick.indexOf("writeWorldState(journalKey,update)");
  const commit=tick.indexOf("applyCropTickJournal(block,update)");
  assert.ok(save>=0,"crop update journal write must exist");
  assert.ok(commit>save,"journal must be durable before world-state commit");
  assert.match(tick,/if\(!writeWorldState\(journalKey,update\)\)/);
});

test("crop journal reader distinguishes absent, valid, and malformed persisted data",()=>{
 const helper=runtime.slice(runtime.indexOf("function readCropTickJournal(key){"),runtime.indexOf("function writeWorldStateIfChanged",runtime.indexOf("function readCropTickJournal(key){")));
 assert.ok(helper.includes("raw===undefined"));
 assert.ok(helper.includes("JSON.parse(raw)"));
 assert.ok(helper.includes("Array.isArray(journal)"));
 assert.ok(helper.includes("valid:false"));
});
test("malformed crop journals are preserved and pause both crop and soil simulation",()=>{
 const crop=runtime.slice(runtime.indexOf("function cropTick(block){"),runtime.indexOf("function fireTick",runtime.indexOf("function cropTick(block){")));
 const recovery=runtime.slice(runtime.indexOf("function recoverPendingCropJournalAboveSoil"),runtime.indexOf("function soilTick",runtime.indexOf("function recoverPendingCropJournalAboveSoil")));
 assert.ok(crop.includes("if(!pendingResult.valid)"));
 assert.ok(crop.includes("simulation paused"));
 assert.ok(recovery.includes("if(!pendingResult.valid)"));
 assert.ok(recovery.includes("soil update paused"));
 assert.ok(crop.indexOf("if(!pendingResult.valid)")<crop.indexOf("writeWorldState(journalKey,update)"));
});

test("crop tick recovers a pending journal before simulating another growth interval",()=>{
  const tick=extract("cropTick","fireTick");
  const recovery=tick.indexOf("if(pendingResult.present)");
  const ageRead=tick.indexOf('getState("tfc:age")');
  const simulation=tick.indexOf("advanceCropNutrientCycle(");
  assert.ok(recovery>=0,"pending journal recovery branch must exist");
  assert.ok(ageRead>recovery,"recovery must run before reading crop stage");
  assert.ok(simulation>recovery,"recovery must run before another simulation");
  assert.match(tick,/if\(!pendingResult.valid\)[\s\S]*?return;/);
  assert.match(tick,/applyCropTickJournal\(block,pendingResult\.journal\)/);
});

test("crop journal validates bounded soil, nutrient absorption, crop identity and stage before replay",()=>{
  const journal=extract("applyCropTickJournal","cropTick");
  for(const token of [
    'journal.version!==1',
    'journal.soil[key]>=0&&journal.soil[key]<=100',
    'journal.absorbed[key]>=0',
    'journal.quality>1',
    'journal.progress>=100',
    'journal.age>(CROP_PROFILES[journal.cropType]?.growthStages??4)-1',
    '!CROP_PROFILES[journal.cropType]'
  ]) assert.ok(journal.includes(token),"missing journal validation: "+token);
});

test("crop journal replay restores all persistent crop simulation fields",()=>{
  const journal=extract("applyCropTickJournal","cropTick");
  for(const token of [
    'soilKey(soilBlock)',
    'posKey(block,"crop_absorbed_nutrients")',
    'posKey(block,"crop_expiry")',
    'posKey(block,"crop_expired")',
    'posKey(block,"crop_quality")',
    'posKey(block,"crop_yield_weight")',
    'posKey(block,"crop_progress")',
    'posKey(block,"crop_last_update")'
  ]) assert.ok(journal.includes(token),"missing journal replay field: "+token);
});

test("mature two-block crop journal restores a missing upper half without overwriting another block",()=>{
 const journal=extract("applyCropTickJournal","cropTick");
 assert.ok(journal.includes("if(journal.createUpper||(CROP_PROFILES[journal.cropType].twoBlock&&journal.age>=CROP_PROFILES[journal.cropType].bottomStages))"));
 assert.ok(journal.includes("if(!upperBlock.isAir)"));
 assert.ok(journal.includes('upperBlock.typeId!=="tfc:crop"'));
 assert.ok(journal.includes('upperBlock.permutation.getState("tfc:part")!=="upper"'));
 assert.ok(journal.includes('upperBlock.setType("tfc:crop")'));
 assert.ok(journal.includes('withState("tfc:part","upper")'));
});
test("two-block crop upper half is created with the lower crop's current growth stage",()=>{
  const journal=extract("applyCropTickJournal","cropTick");
  assert.match(journal,/if\(journal\.createUpper\|\|/);
  assert.match(journal,/upperBlock\.isAir/);
  assert.match(journal,/withState\("tfc:part","upper"\)/);
  assert.match(journal,/upperBlock\.setType\("tfc:crop"\)/);
  assert.match(journal,/withState\("tfc:age",journal\.age\)/);
});
test("two-block crop upper half advances to maturity with the lower half during journal replay",()=>{
 const journal=extract("applyCropTickJournal","cropTick");
 assert.match(journal,/CROP_PROFILES\[journal\.cropType\]\.twoBlock&&journal\.age>=CROP_PROFILES\[journal\.cropType\]\.bottomStages/);
 assert.match(journal,/upperBlock\.permutation\.getState\("tfc:crop_type"\)!==journal\.cropType/);
 assert.match(journal,/upperBlock\.setPermutation\(upperBlock\.permutation\.withState\("tfc:crop_type",journal\.cropType\)/);
});


test("crop journal replay rejects a replaced crop block and mismatched crop identity",()=>{
  const journal=extract("applyCropTickJournal","cropTick");
  assert.match(journal,/block\?\.typeId!=="tfc:crop"/);
  assert.match(journal,/getState\("tfc:crop_type"\)\?\?"wheat"\)!==journal\.cropType/);
});

test("crop journal replay only creates a two-block upper half in valid crop space",()=>{
  const journal=extract("applyCropTickJournal","cropTick");
  assert.match(journal,/journal\.createUpper&&\(!CROP_PROFILES\[journal\.cropType\]\.twoBlock\|\|journal\.age<CROP_PROFILES\[journal\.cropType\]\.bottomStages\)/);
  assert.match(journal,/upperBlock=block\.above\(\)/);
  assert.match(journal,/upperBlock\.typeId!=="tfc:crop"\|\|upperBlock\.permutation\.getState\("tfc:part"\)!=="upper"/);
  assert.ok(journal.indexOf("if(journal.createUpper)")<journal.indexOf("const writes=["));
  assert.ok(journal.indexOf("const writes=[")<journal.indexOf("for(const [stateKey,value] of writes)"));
});

test("crop journal recovery synchronizes dead condition to lower and upper crop blocks",()=>{
 const commit=runtime.slice(runtime.indexOf("function applyCropTickJournal"),runtime.indexOf("let agricultureTickSampleCounter"));
 assert.ok(commit.includes('const condition=journal.expired?"dead":"healthy"'));
 assert.ok(commit.includes('.withState("tfc:condition",condition)'));
 assert.ok(commit.includes('block.permutation.getState("tfc:condition")!==condition'));
 assert.ok(commit.includes('.withState("tfc:part","upper").withState("tfc:condition",condition)'));
});
