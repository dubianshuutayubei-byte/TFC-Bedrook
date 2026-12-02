import test from "node:test";
import assert from "node:assert/strict";
import { recordRuntimeTask, getRuntimeDiagnostics, formatRuntimeDiagnostics, getAgricultureStorageDiagnostics, formatAgricultureStorageDiagnostics } from "../packs/behavior_pack/scripts/core/runtime-diagnostics.mjs";
import { runRuntimeSelfTests } from "../packs/behavior_pack/scripts/runtime-self-tests.mjs";

test("runtime diagnostics tracks durations and failures",()=>{
 const before=getRuntimeDiagnostics().length;
 recordRuntimeTask("test-task",Date.now()-4,true);
 const row=getRuntimeDiagnostics().find(x=>x.name==="test-task");
 assert.ok(row);assert.equal(row.failures,1);assert.ok(row.lastMs>=0);assert.ok(getRuntimeDiagnostics().length>=before);
 assert.match(formatRuntimeDiagnostics(),/test-task/);
 assert.doesNotMatch(formatRuntimeDiagnostics(),/\\n/);
});
test("runtime self-test suite passes pure service contracts",()=>{
 const results=runRuntimeSelfTests();
 assert.ok(results.length>=5);
 assert.deepEqual(results.filter(x=>!x.ok),[]);
});

test("agriculture storage diagnostics counts every crop metadata prefix",()=>{
 const ids=[
  "tfc:soil:minecraft:overworld:0,64,0",
  "tfc:soil:minecraft:overworld:1,64,0",
  "tfc:crop_progress:minecraft:overworld:0,65,0",
  "tfc:crop_quality:minecraft:overworld:0,65,0",
  "tfc:crop_yield_weight:minecraft:overworld:0,65,0",
  "tfc:crop_absorbed_nutrients:minecraft:overworld:0,65,0",
  "tfc:crop_expiry:minecraft:overworld:0,65,0",
  "tfc:crop_expired:minecraft:overworld:0,65,0",
  "tfc:crop_last_update:minecraft:overworld:0,65,0",
  "tfc:crop_update_journal:minecraft:overworld:0,65,0",
  "tfc:crop_spread_parent:minecraft:overworld:0,65,0",
  "tfc:crop_spread_used:minecraft:overworld:0,65,0",
  "tfc:player_state"
 ];
 const fake={getDynamicPropertyIds:()=>ids,getDynamicPropertyTotalByteCount:()=>4096};
 const result=getAgricultureStorageDiagnostics(fake);
 assert.deepEqual(result,{totalProperties:13,totalBytes:4096,soilProperties:2,cropProperties:10,cropJournals:1,cropBreakdown:{crop_progress:1,crop_quality:1,crop_yield_weight:1,crop_absorbed_nutrients:1,crop_expiry:1,crop_expired:1,crop_last_update:1,crop_update_journal:1,crop_spread_parent:1,crop_spread_used:1},journalStats:null});
 const report=formatAgricultureStorageDiagnostics(fake);
 assert.match(report,/土壌=2件/);
 assert.match(report,/crop_progress=1/);
 assert.match(report,/crop_spread_used=1/);
 assert.match(report,/4096 bytes/);
 assert.doesNotMatch(report,/\\n/);
});
test("agriculture storage diagnostics handles an empty crop registry",()=>{
 const fake={getDynamicPropertyIds:()=>["tfc:soil:minecraft:overworld:0,64,0"],getDynamicPropertyTotalByteCount:()=>32};
 const result=getAgricultureStorageDiagnostics(fake);
 assert.equal(result.cropProperties,0);
 assert.equal(result.cropJournals,0);
 assert.ok(Object.values(result.cropBreakdown).every(count=>count===0));
 assert.match(formatAgricultureStorageDiagnostics(fake),/作物データなし/);
});
test("agriculture storage diagnostics rejects unavailable or invalid API values",()=>{
 assert.throws(()=>getAgricultureStorageDiagnostics({}),/required/);
 assert.throws(()=>getAgricultureStorageDiagnostics({getDynamicPropertyIds:()=>null,getDynamicPropertyTotalByteCount:()=>0}),/array of strings/);
 assert.throws(()=>getAgricultureStorageDiagnostics({getDynamicPropertyIds:()=>["valid",null],getDynamicPropertyTotalByteCount:()=>0}),/array of strings/);
 assert.throws(()=>getAgricultureStorageDiagnostics({getDynamicPropertyIds:()=>[],getDynamicPropertyTotalByteCount:()=>-1}),/non-negative/);
});

test("agriculture diagnostics measures pending journal validity and character sizes on demand",()=>{
 const entries={
  "tfc:crop_update_journal:valid":JSON.stringify({version:1,age:2}),
  "tfc:crop_update_journal:invalid":"{broken",
  "tfc:crop_progress:minecraft:overworld:0,65,0":"0"
 };
 const fake={getDynamicPropertyIds:()=>Object.keys(entries),getDynamicPropertyTotalByteCount:()=>64,getDynamicProperty:key=>entries[key]};
 const result=getAgricultureStorageDiagnostics(fake);
 assert.deepEqual(result.journalStats,{valid:1,invalid:1,totalChars:entries["tfc:crop_update_journal:valid"].length+entries["tfc:crop_update_journal:invalid"].length,maxChars:entries["tfc:crop_update_journal:valid"].length});
 const report=formatAgricultureStorageDiagnostics(fake);
 assert.match(report,/ジャーナル有効=1件/);
 assert.match(report,/不正=1件/);
 assert.match(report,/最大=\d+文字/);
});
test("agriculture diagnostics remains compatible when dynamic-property values cannot be read",()=>{
 const fake={getDynamicPropertyIds:()=>[],getDynamicPropertyTotalByteCount:()=>0};
 assert.equal(getAgricultureStorageDiagnostics(fake).journalStats,null);
 assert.match(formatAgricultureStorageDiagnostics(fake),/ジャーナル内容の取得APIなし/);
});
