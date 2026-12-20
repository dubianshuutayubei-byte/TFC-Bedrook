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
  }
  getLore() { return [...this.lore]; }
  setLore(lines) { this.lore = [...lines]; }
  getDynamicPropertyIds() { return [...this.properties.keys()]; }
  getDynamicProperty(id) { return this.properties.get(id); }
  setDynamicProperty(id, value) { this.properties.set(id, value); }
}

test("codec round-trips lore and supported dynamic property types", () => {
  const source = new MockItemStack("tfc:small_vessel", 1, false);
  source.setLore(["鮮度: 90"]);
  source.setDynamicProperty("tfc:fluid_amount", 125);
  source.setDynamicProperty("tfc:sealed", true);
  source.setDynamicProperty("tfc:label", "保存壺");
  source.setDynamicProperty("tfc:offset", { x: 1, y: 2, z: 3 });
  const serialized = serializeRecoverableItemStack(source);
  assert.equal(serialized.ok, true);
  const restored = restoreRecoverableItemStack(serialized.stack, MockItemStack);
  assert.deepEqual(restored.getLore(), ["鮮度: 90"]);
  assert.deepEqual(restored.getDynamicPropertyIds(), source.getDynamicPropertyIds());
  for (const id of source.getDynamicPropertyIds()) {
    assert.deepEqual(restored.getDynamicProperty(id), source.getDynamicProperty(id));
  }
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

test("codec refuses property read failures and malformed snapshots", () => {
  const source = new MockItemStack("tfc:small_vessel", 1, false);
  source.getDynamicPropertyIds = () => { throw new Error("blocked"); };
  assert.equal(serializeRecoverableItemStack(source).ok, false);
  assert.throws(() => restoreRecoverableItemStack({}, MockItemStack));
});
