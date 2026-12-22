import test from "node:test";
import assert from "node:assert/strict";
import {
  serializeRecoverableItemStack,
  restoreRecoverableItemStack
} from "../packs/behavior_pack/scripts/core/drop-item-stack-codec.mjs";

class MockItemStack {
  constructor(typeId, amount = 1, stackable = false) {
    this.typeId = typeId;
    this.amount = amount;
    this.isStackable = stackable;
    this.lore = [];
    this.properties = new Map();
    this.nameTag = undefined;
    this.keepOnDeath = false;
    this.lockMode = "none";
    this.canDestroy = [];
    this.canPlaceOn = [];
  }
  getLore() { return [...this.lore]; }
  setLore(lines) { this.lore = [...lines]; }
  getCanDestroy() { return [...this.canDestroy]; }
  getCanPlaceOn() { return [...this.canPlaceOn]; }
  setCanDestroy(values) { this.canDestroy = values ? [...values] : []; }
  setCanPlaceOn(values) { this.canPlaceOn = values ? [...values] : []; }
  getDynamicPropertyIds() { return [...this.properties.keys()]; }
  getDynamicProperty(id) { return this.properties.get(id); }
  setDynamicProperty(id, value) { this.properties.set(id, value); }
}

test("codec round-trips lore, mutable metadata and supported dynamic property types", () => {
  const source = new MockItemStack("tfc:small_vessel", 1, false);
  source.setLore(["鮮度: 90"]);
  source.nameTag = "熟成中の保存壺";
  source.keepOnDeath = true;
  source.lockMode = "inventory";
  source.setCanDestroy(["minecraft:stone"]);
  source.setCanPlaceOn(["minecraft:dirt"]);
  source.setDynamicProperty("tfc:fluid_amount", 125);
  source.setDynamicProperty("tfc:sealed", true);
  source.setDynamicProperty("tfc:label", "保存壺");
  source.setDynamicProperty("tfc:offset", { x: 1, y: 2, z: 3 });

  const serialized = serializeRecoverableItemStack(source);
  assert.equal(serialized.ok, true);
  const restored = restoreRecoverableItemStack(serialized.stack, MockItemStack);
  assert.deepEqual(restored.getLore(), ["鮮度: 90"]);
  assert.equal(restored.nameTag, source.nameTag);
  assert.equal(restored.keepOnDeath, true);
  assert.equal(restored.lockMode, "inventory");
  assert.deepEqual(restored.getCanDestroy(), ["minecraft:stone"]);
  assert.deepEqual(restored.getCanPlaceOn(), ["minecraft:dirt"]);
  assert.deepEqual(restored.getDynamicPropertyIds(), source.getDynamicPropertyIds());
  for (const id of source.getDynamicPropertyIds()) {
    assert.deepEqual(restored.getDynamicProperty(id), source.getDynamicProperty(id));
  }
});

test("codec preserves explicit default metadata values", () => {
  const source = new MockItemStack("minecraft:apple", 1, false);
  const serialized = serializeRecoverableItemStack(source);
  assert.equal(serialized.ok, true);
  const restored = restoreRecoverableItemStack(serialized.stack, MockItemStack);
  assert.equal(restored.nameTag, undefined);
  assert.equal(restored.keepOnDeath, false);
  assert.equal(restored.lockMode, "none");
  assert.deepEqual(restored.getCanDestroy(), []);
  assert.deepEqual(restored.getCanPlaceOn(), []);
});

test("codec refuses stackable items carrying custom dynamic properties", () => {
  const source = new MockItemStack("minecraft:apple", 3, true);
  source.setDynamicProperty("custom:data", "unsafe");
  assert.equal(serializeRecoverableItemStack(source).ok, false);
});

test("codec refuses unsupported dynamic property values instead of dropping them", () => {
  const source = new MockItemStack("tfc:small_vessel", 1, false);
  source.setDynamicProperty("custom:data", { nested: true });
  const result = serializeRecoverableItemStack(source);
  assert.equal(result.ok, false);
  assert.match(result.reason, /unsupported/);
});

test("codec refuses unreadable metadata and malformed snapshots", () => {
  const source = new MockItemStack("tfc:small_vessel", 1, false);
  source.getDynamicPropertyIds = () => { throw new Error("blocked"); };
  assert.equal(serializeRecoverableItemStack(source).ok, false);
  assert.throws(() => restoreRecoverableItemStack({}, MockItemStack));
});

test("codec refuses to snapshot when lore or dynamic-property enumeration APIs are unavailable", () => {
  const missingLore = new MockItemStack("tfc:small_vessel", 1, false);
  missingLore.getLore = undefined;
  assert.equal(serializeRecoverableItemStack(missingLore).ok, false);

  const missingProperties = new MockItemStack("tfc:small_vessel", 1, false);
  missingProperties.getDynamicPropertyIds = undefined;
  assert.equal(serializeRecoverableItemStack(missingProperties).ok, false);
});

test("codec refuses unsupported lock modes and unavailable restriction APIs", () => {
  const source = new MockItemStack("minecraft:apple", 1, false);
  source.lockMode = "unknown";
  assert.equal(serializeRecoverableItemStack(source).ok, false);
  const snapshot = serializeRecoverableItemStack(new MockItemStack("minecraft:apple", 1, false)).stack;
  class IncompleteStack extends MockItemStack {
    setCanDestroy = undefined;
  }
  assert.throws(() => restoreRecoverableItemStack(snapshot, IncompleteStack), /APIs are unavailable/);
});
