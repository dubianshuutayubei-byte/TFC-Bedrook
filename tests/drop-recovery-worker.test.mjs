import test from "node:test";
import assert from "node:assert/strict";
import { enqueueRecoverableDrop } from "../packs/behavior_pack/scripts/core/drop-recovery-service.mjs";
import {
  DROP_RECOVERY_MAX_ATTEMPTS_PER_TICK,
  DROP_RECOVERY_MAX_RECORDS_PER_TICK,
  processDropRecoveryBatch,
  createWorldDropRecoveryWorker
} from "../packs/behavior_pack/scripts/core/drop-recovery-worker.mjs";

function record(token) {
  return {
    token, dimensionId: "minecraft:overworld", location: { x: 1, y: 64, z: 1 },
    stack: { typeId: "tfc:food/apple", amount: 1, lore: ["fresh"], dynamicProperties: [] },
    createdAt: 1
  };
}
function journalWith(...tokens) {
  return tokens.reduce((journal, token) => enqueueRecoverableDrop(journal, record(token)), {});
}

test("worker persists attempting before spawning and persists delivery after tagging", async () => {
  const events = [];
  const result = await processDropRecoveryBatch({
    journal: journalWith("a"),
    findTaggedDrop: async () => { events.push("find"); return false; },
    persist: async journal => { events.push("persist:" + journal.entries[0].status); return true; },
    spawnTaggedDrop: async () => { events.push("spawn_and_tag"); return true; }
  });
  assert.deepEqual(events, ["find", "persist:attempting", "spawn_and_tag", "persist:delivered"]);
  assert.equal(result.journal.entries[0].status, "delivered");
  assert.equal(result.outcomes[0].status, "delivered");
});

test("worker does not spawn when attempting state cannot be persisted", async () => {
  let spawns = 0;
  const result = await processDropRecoveryBatch({
    journal: journalWith("a"),
    findTaggedDrop: async () => false,
    persist: async () => false,
    spawnTaggedDrop: async () => { spawns++; return true; }
  });
  assert.equal(spawns, 0);
  assert.equal(result.journal.entries[0].status, "queued");
  assert.equal(result.outcomes[0].status, "deferred_before_spawn");
});

test("worker reconciles an existing tagged entity without spawning again", async () => {
  let spawns = 0;
  const result = await processDropRecoveryBatch({
    journal: journalWith("a"),
    findTaggedDrop: async () => true,
    persist: async () => true,
    spawnTaggedDrop: async () => { spawns++; return true; }
  });
  assert.equal(spawns, 0);
  assert.equal(result.journal.entries[0].status, "delivered");
});

test("worker converts an absent attempted drop to uncertain and never retries", async () => {
  const attempted = journalWith("a");
  attempted.entries[0].status = "attempting";
  let spawns = 0;
  const result = await processDropRecoveryBatch({
    journal: attempted,
    findTaggedDrop: async () => false,
    persist: async () => true,
    spawnTaggedDrop: async () => { spawns++; return true; }
  });
  assert.equal(spawns, 0);
  assert.equal(result.journal.entries[0].status, "uncertain");
  assert.equal(result.outcomes[0].status, "uncertain_no_retry");
});

test("query and spawn uncertainty never trigger an automatic second spawn", async () => {
  let spawns = 0;
  const first = await processDropRecoveryBatch({
    journal: journalWith("a"),
    findTaggedDrop: async () => null,
    persist: async () => true,
    spawnTaggedDrop: async () => { spawns++; return true; }
  });
  assert.equal(first.journal.entries[0].status, "queued");
  assert.equal(first.outcomes[0].status, "deferred_query");
  const second = await processDropRecoveryBatch({
    journal: first.journal,
    findTaggedDrop: async () => false,
    persist: async () => true,
    spawnTaggedDrop: async () => { spawns++; return false; }
  });
  assert.equal(second.journal.entries[0].status, "attempting");
  assert.equal(second.outcomes[0].status, "uncertain_spawn_result");
  assert.equal(spawns, 1);
});

test("worker enforces per-tick spawn and scan bounds", async () => {
  let scans = 0, spawns = 0;
  const result = await processDropRecoveryBatch({
    journal: journalWith("a", "b", "c", "d", "e", "f"),
    findTaggedDrop: async () => { scans++; return false; },
    persist: async () => true,
    spawnTaggedDrop: async () => { spawns++; return true; },
    maxAttempts: 1,
    maxRecords: 3
  });
  assert.equal(scans, 3);
  assert.equal(spawns, 1);
  assert.equal(result.attempts, 1);
  assert.equal(DROP_RECOVERY_MAX_ATTEMPTS_PER_TICK, 2);
  assert.equal(DROP_RECOVERY_MAX_RECORDS_PER_TICK, 4);
});

test("worker rejects invalid limits and missing adapters", async () => {
  await assert.rejects(() => processDropRecoveryBatch({ maxRecords: -1 }));
});


test("worker rotates records with unavailable entity queries to prevent queue starvation", async () => {
  const initial = journalWith("a", "b", "c", "d", "e");
  const seen = [];
  const first = await processDropRecoveryBatch({
    journal: initial, maxRecords: 4, maxAttempts: 0,
    findTaggedDrop: async entry => { seen.push(entry.token); return null; },
    persist: async () => true,
    spawnTaggedDrop: async () => false
  });
  assert.deepEqual(seen, ["a", "b", "c", "d"]);
  assert.deepEqual(first.journal.entries.map(entry => entry.token), ["e", "a", "b", "c", "d"]);
  const secondSeen = [];
  await processDropRecoveryBatch({
    journal: first.journal, maxRecords: 1, maxAttempts: 0,
    findTaggedDrop: async entry => { secondSeen.push(entry.token); return null; },
    persist: async () => true,
    spawnTaggedDrop: async () => false
  });
  assert.deepEqual(secondSeen, ["e"]);
});


test("worker acknowledges source cleanup before pruning delivered idempotency records", async () => {
  const base = journalWith("a");
  base.entries[0] = { ...base.entries[0], status:"delivered", sourceKey:"tfc:barrel:key", batchId:"batch-a", sourceCleared:false };
  const events = [];
  const result = await processDropRecoveryBatch({
    journal:base, maxRecords:4,
    clearSourceState:async entry=>{events.push("clear:"+entry.batchId);return true;},
    findTaggedDrop:async()=>false,
    spawnTaggedDrop:async()=>false,
    persist:async journal=>{events.push("persist:"+journal.entries.map(e=>e.sourceCleared?"cleared":e.status).join(","));return true;}
  });
  assert.deepEqual(events,["clear:batch-a","persist:cleared","persist:"]);
  assert.equal(result.journal.entries.length,0);
  assert.deepEqual(result.outcomes.map(x=>x.status),["source_cleared"]);
});

test("worker keeps delivered records when source cleanup cannot be confirmed", async () => {
  const base = journalWith("a");
  base.entries[0] = { ...base.entries[0], status:"delivered", sourceKey:"tfc:barrel:key", batchId:"batch-a", sourceCleared:false };
  const result = await processDropRecoveryBatch({
    journal:base, maxRecords:4,
    clearSourceState:async()=>false,
    findTaggedDrop:async()=>false,
    spawnTaggedDrop:async()=>false,
    persist:async()=>true
  });
  assert.equal(result.journal.entries.length,1);
  assert.equal(result.journal.entries[0].sourceCleared,false);
  assert.equal(result.outcomes[0].status,"deferred_source_cleanup");
});


test("worker never spawns a queued drop until its source state is acknowledged cleared", async () => {
 const base=journalWith("blocked");
 base.entries[0]={...base.entries[0],sourceKey:"tfc:barrel:blocked",batchId:"batch-blocked",sourceCleared:false};
 let spawns=0;
 const result=await processDropRecoveryBatch({
  journal:base,maxRecords:4,
  clearSourceState:async()=>false,
  findTaggedDrop:async()=>false,
  spawnTaggedDrop:async()=>{spawns++;return true;},
  persist:async()=>true
 });
 assert.equal(spawns,0);
 assert.equal(result.journal.entries[0].status,"queued");
 assert.equal(result.journal.entries[0].sourceCleared,false);
});

test("worker retains legacy delivered entries without source acknowledgement metadata", async () => {
 const base=journalWith("legacy");
 base.entries[0]={...base.entries[0],status:"delivered"};
 const result=await processDropRecoveryBatch({
  journal:base,maxRecords:4,clearSourceState:async()=>true,
  findTaggedDrop:async()=>true,spawnTaggedDrop:async()=>false,persist:async()=>true
 });
 assert.equal(result.journal.entries.length,1);
});


test("world worker adapter forwards source cleanup callback and persists journal", async () => {
 let stored;
 const world={
  getDynamicProperty(){return stored;},
  setDynamicProperty(_id,value){stored=value;}
 };
 const initial=journalWith("adapter");
 initial.entries[0]={...initial.entries[0],sourceKey:"tfc:barrel:adapter",batchId:"batch-adapter",sourceCleared:false};
 const adapter=createWorldDropRecoveryWorker(world,{
  clearSourceState:async()=>true,
  findTaggedDrop:async()=>false,
  spawnTaggedDrop:async()=>true
 });
 const result=await adapter({journal:initial,maxRecords:4});
 assert.equal(result.journal.entries.length,0);
 assert.ok(typeof stored==="string");
});


test("worker survives a crash window after source cleanup but before acknowledgement is persisted", async () => {
  const base = journalWith("interrupted");
  base.entries[0] = {
    ...base.entries[0],
    sourceKey: "tfc:barrel:interrupted",
    batchId: "batch-interrupted",
    sourceCleared: false
  };

  let sourceExists = true;
  let firstRunSpawns = 0;
  const first = await processDropRecoveryBatch({
    journal: base,
    clearSourceState: async () => {
      sourceExists = false;
      return true;
    },
    findTaggedDrop: async () => false,
    spawnTaggedDrop: async () => { firstRunSpawns++; return true; },
    persist: async () => false
  });

  assert.equal(sourceExists, false);
  assert.equal(firstRunSpawns, 0);
  assert.equal(first.journal.entries[0].sourceCleared, false);
  assert.equal(first.outcomes[0].status, "deferred_source_ack_persist");

  let secondRunSpawns = 0;
  const second = await processDropRecoveryBatch({
    journal: first.journal,
    clearSourceState: async () => !sourceExists,
    findTaggedDrop: async () => false,
    spawnTaggedDrop: async () => { secondRunSpawns++; return true; },
    persist: async () => true
  });

  assert.equal(secondRunSpawns, 1);
  assert.equal(second.journal.entries.length, 0);
  assert.deepEqual(second.outcomes.map(outcome => outcome.status), ["source_cleared", "delivered"]);
});
