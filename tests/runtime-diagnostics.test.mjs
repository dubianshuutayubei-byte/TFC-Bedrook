import test from "node:test";
import assert from "node:assert/strict";
import { recordRuntimeTask, getRuntimeDiagnostics, formatRuntimeDiagnostics } from "../packs/behavior_pack/scripts/core/runtime-diagnostics.mjs";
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
