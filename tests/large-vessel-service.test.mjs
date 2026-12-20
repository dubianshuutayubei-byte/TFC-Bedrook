import test from "node:test";
import assert from "node:assert/strict";
import {
  LARGE_VESSEL_CAPACITY,
  createLargeVesselState,
  insertLargeVesselItem,
  removeLargeVesselItem,
  toggleLargeVesselSeal,
  advanceLargeVesselState
} from "../packs/behavior_pack/scripts/core/large-vessel-service.mjs";

test("large vessel has nine slots and stores items without merging their metadata", () => {
  let state = createLargeVesselState();
  const inserted = insertLargeVesselItem(state, { id: "tfc:raw_meat", amount: 3, lore: ["fresh"], freshness: 90 }, 1000);
  assert.equal(inserted.ok, true);
  assert.equal(inserted.slot, 0);
  assert.equal(inserted.state.slots.length, LARGE_VESSEL_CAPACITY);
  assert.equal(inserted.state.slots[0].amount, 3);
  assert.deepEqual(inserted.state.slots[0].lore, ["fresh"]);
});

test("large vessel rejects insertion and removal while sealed", () => {
  const sealed = toggleLargeVesselSeal(createLargeVesselState());
  assert.equal(insertLargeVesselItem(sealed, { id: "tfc:grain", amount: 1 }, 1000).reason, "sealed");
  assert.equal(removeLargeVesselItem(sealed, 0).reason, "sealed");
});

test("large vessel capacity is enforced and items can be recovered", () => {
  let state = createLargeVesselState();
  for (let i = 0; i < 9; i++) {
    const result = insertLargeVesselItem(state, { id: "tfc:grain", amount: 1 }, 1000);
    assert.equal(result.ok, true);
    state = result.state;
  }
  assert.equal(insertLargeVesselItem(state, { id: "tfc:grain", amount: 1 }, 1000).reason, "full");
  const removed = removeLargeVesselItem(state, 4);
  assert.equal(removed.ok, true);
  assert.equal(removed.item.id, "tfc:grain");
  assert.equal(removed.state.slots[4], null);
});

test("sealed large vessel slows food freshness loss by half", () => {
  const base = insertLargeVesselItem(createLargeVesselState(), {
    id: "tfc:raw_meat", amount: 1, freshness: 100, lastUpdatedMs: 1000
  }, 1000).state;
  const open = advanceLargeVesselState(base, 3601000, { "tfc:raw_meat": 10 }, 20);
  const sealed = advanceLargeVesselState(toggleLargeVesselSeal(base), 3601000, { "tfc:raw_meat": 10 }, 20);
  assert.equal(open.slots[0].freshness, 90);
  assert.equal(sealed.slots[0].freshness, 95);
});

test("spoiled food changes to the generic spoiled-food item", () => {
  const state = insertLargeVesselItem(createLargeVesselState(), {
    id: "tfc:raw_meat", amount: 1, freshness: 1, lastUpdatedMs: 1000
  }, 1000).state;
  const advanced = advanceLargeVesselState(state, 3601000, { "tfc:raw_meat": 10 }, 20);
  assert.equal(advanced.slots[0].id, "tfc:spoiled_food");
});

test("large vessel retains brined and pickled preservation",()=>{
 const make=(traits)=>insertLargeVesselItem(createLargeVesselState(),{id:"tfc:raw_meat",amount:1,freshness:100,lore:[`§0TFCBARRELTRAITS:${JSON.stringify(traits)}`]},1000).state;
 const plain=advanceLargeVesselState(make([]),3601000,{"tfc:raw_meat":10},20);
 const brined=advanceLargeVesselState(make(["brined"]),3601000,{"tfc:raw_meat":10},20);
 const pickled=advanceLargeVesselState(make(["brined","pickled"]),3601000,{"tfc:raw_meat":10},20);
 assert.ok(brined.slots[0].freshness>plain.slots[0].freshness);
 assert.ok(pickled.slots[0].freshness>brined.slots[0].freshness);
});


test("pre-preserved food profile rates are not multiplied by profile preservation a second time",()=>{
 const state=insertLargeVesselItem(createLargeVesselState(),{id:"tfc:dried_fruit",amount:1,freshness:100,lastUpdatedMs:1000},1000).state;
 const open=advanceLargeVesselState(state,3601000,{"tfc:dried_fruit":0.00449},20);
 const sealed=advanceLargeVesselState(toggleLargeVesselSeal(state),3601000,{"tfc:dried_fruit":0.00449},20);
 assert.ok(Math.abs(open.slots[0].freshness-99.99551)<1e-9);
 assert.ok(Math.abs(sealed.slots[0].freshness-99.997755)<1e-9);
});
test("large vessel freshness clock never regresses when world time moves backwards",()=>{
 const base=insertLargeVesselItem(createLargeVesselState(),{id:"tfc:raw_meat",amount:1,freshness:100,lastUpdatedMs:1000},1000).state;
 const advanced=advanceLargeVesselState(base,3601000,{"tfc:raw_meat":10},20);
 const rollback=advanceLargeVesselState(advanced,1801000,{"tfc:raw_meat":10},20);
 assert.equal(rollback.slots[0].freshness,90);
 assert.equal(rollback.slots[0].lastUpdatedMs,3601000);
});
