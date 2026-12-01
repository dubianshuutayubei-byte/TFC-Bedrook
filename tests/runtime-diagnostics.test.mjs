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
});
test("runtime self-test suite passes pure service contracts",()=>{
 const results=runRuntimeSelfTests();
 assert.ok(results.length>=5);
 assert.deepEqual(results.filter(x=>!x.ok),[]);
});

test("agriculture storage diagnostics counts soil, crop and journal keys",()=>{
 const ids=["tfc:soil:minecraft:overworld:0,64,0","tfc:soil:minecraft:overworld:1,64,0","tfc:crop_progress:minecraft:overworld:0,65,0","tfc:crop_update_journal:minecraft:overworld:0,65,0","tfc:player_state"];
 const fake={getDynamicPropertyIds:()=>ids,getDynamicPropertyTotalByteCount:()=>4096};

 const result=getAgricultureStorageDiagnostics(fake);
 assert.deepEqual(result,{totalProperties:5,totalBytes:4096,soilProperties:2,cropProperties:2,cropJournals:1,cropBreakdown:{crop_progress:1,crop_quality:0,crop_yield_weight:0,crop_absorbed_nutrients:0,crop_expiry:0,crop_expired:0,crop_last_update:0,crop_update_journal:1,crop_spread_parent:0,crop_spread_used:0}});
 assert.match(formatAgricultureStorageDiagnostics(fake),/土壌=2件/);\n assert.match(formatAgricultureStorageDiagnostics(fake),/crop_progress=1/);
});
test("agriculture storage diagnostics rejects unavailable or invalid API values",()=>{
 assert.throws(()=>getAgricultureStorageDiagnostics({}),/required/);
 assert.throws(()=>getAgricultureStorageDiagnostics({getDynamicPropertyIds:()=>null,getDynamicPropertyTotalByteCount:()=>0}),/array/);
 assert.throws(()=>getAgricultureStorageDiagnostics({getDynamicPropertyIds:()=>[],getDynamicPropertyTotalByteCount:()=>-1}),/non-negative/);
});
