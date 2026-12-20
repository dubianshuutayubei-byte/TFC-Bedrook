const SUPPORTED_PROPERTY_TYPES = new Set(["string", "number", "boolean"]);

function encodeDynamicProperty(value) {
  if (value === undefined) return { supported: false, reason: "undefined dynamic property" };
  if (value === null) return { supported: false, reason: "null dynamic property" };
  if (typeof value === "string" || typeof value === "boolean") {
    return { supported: true, value: { type: typeof value, value } };
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    return { supported: true, value: { type: "number", value } };
  }
  if (typeof value === "object" && ["x", "y", "z"].every(key => Number.isFinite(value[key]))) {
    return { supported: true, value: { type: "vector3", value: { x: value.x, y: value.y, z: value.z } } };
  }
  return { supported: false, reason: "unsupported dynamic property value type" };
}

function decodeDynamicProperty(encoded) {
  if (!encoded || typeof encoded.id !== "string" || !encoded.id
    || !encoded.value || !SUPPORTED_PROPERTY_TYPES.has(encoded.value.type)
      && encoded.value.type !== "vector3") {
    throw new TypeError("invalid encoded item dynamic property");
  }
  const value = encoded.value.value;
  if (encoded.value.type === "vector3") {
    if (!value || !["x", "y", "z"].every(key => Number.isFinite(value[key]))) {
      throw new TypeError("invalid vector3 item dynamic property");
    }
    return { id: encoded.id, value: { x: value.x, y: value.y, z: value.z } };
  }
  if (typeof value !== encoded.value.type
    || (encoded.value.type === "number" && !Number.isFinite(value))) {
    throw new TypeError("invalid item dynamic property value");
  }
  return { id: encoded.id, value };
}

/**
 * Snapshot an ItemStack without losing metadata. Unsupported property values,
 * or custom properties on stackable items, cause a hard refusal rather than
 * silently dropping data.
 */
export function serializeRecoverableItemStack(stack) {
  if (!stack || typeof stack.typeId !== "string" || !stack.typeId
    || !Number.isSafeInteger(stack.amount) || stack.amount < 1) {
    return { ok: false, reason: "invalid item stack" };
  }
  let lore = [];
  try {
    lore = typeof stack.getLore === "function" ? stack.getLore() : [];
  } catch {
    return { ok: false, reason: "item lore could not be read" };
  }
  if (!Array.isArray(lore) || !lore.every(line => typeof line === "string")) {
    return { ok: false, reason: "item lore is invalid" };
  }

  let ids = [];
  try {
    ids = typeof stack.getDynamicPropertyIds === "function" ? stack.getDynamicPropertyIds() : [];
  } catch {
    return { ok: false, reason: "item dynamic properties could not be enumerated" };
  }
  if (!Array.isArray(ids)) return { ok: false, reason: "item dynamic property IDs are invalid" };
  if (ids.length > 0 && stack.isStackable === true) {
    return { ok: false, reason: "stackable items with dynamic properties cannot be safely reconstructed" };
  }

  const dynamicProperties = [];
  for (const id of ids) {
    if (typeof id !== "string" || !id) return { ok: false, reason: "invalid item dynamic property ID" };
    let value;
    try { value = stack.getDynamicProperty(id); }
    catch { return { ok: false, reason: "item dynamic property read failed" }; }
    const encoded = encodeDynamicProperty(value);
    if (!encoded.supported) return { ok: false, reason: encoded.reason };
    dynamicProperties.push({ id, value: encoded.value });
  }

  return {
    ok: true,
    stack: { typeId: stack.typeId, amount: stack.amount, lore: [...lore], dynamicProperties }
  };
}

export function restoreRecoverableItemStack(snapshot, ItemStackConstructor) {
  if (!snapshot || typeof snapshot.typeId !== "string"
    || !Number.isSafeInteger(snapshot.amount) || snapshot.amount < 1
    || !Array.isArray(snapshot.lore) || !snapshot.lore.every(line => typeof line === "string")
    || !Array.isArray(snapshot.dynamicProperties)
    || typeof ItemStackConstructor !== "function") {
    throw new TypeError("invalid recoverable item stack snapshot");
  }
  const stack = new ItemStackConstructor(snapshot.typeId, snapshot.amount);
  if (snapshot.dynamicProperties.length > 0 && stack.isStackable === true) {
    throw new Error("cannot restore custom dynamic properties onto a stackable item");
  }
  if (snapshot.lore.length > 0) stack.setLore(snapshot.lore);
  for (const encoded of snapshot.dynamicProperties) {
    const property = decodeDynamicProperty(encoded);
    stack.setDynamicProperty(property.id, property.value);
  }
  return stack;
}
