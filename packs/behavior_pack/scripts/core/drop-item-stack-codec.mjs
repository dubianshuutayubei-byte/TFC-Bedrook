const SUPPORTED_PROPERTY_TYPES = new Set(["string", "number", "boolean"]);
const SUPPORTED_LOCK_MODES = new Set(["none", "inventory", "slot"]);

function encodeDynamicProperty(value) {
  if (value === undefined || value === null) return { supported: false, reason: "undefined or null dynamic property" };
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
    || !encoded.value || (!SUPPORTED_PROPERTY_TYPES.has(encoded.value.type)
      && encoded.value.type !== "vector3")) {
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

function readStringList(stack, methodName) {
  if (typeof stack[methodName] !== "function") {
    throw new Error("required ItemStack API is unavailable: " + methodName);
  }
  const values = stack[methodName]();
  if (!Array.isArray(values) || !values.every(value => typeof value === "string")) {
    throw new TypeError("invalid ItemStack " + methodName + " result");
  }
  return [...values];
}

/**
 * JSON snapshot for the documented mutable ItemStack fields used by recovery.
 * Any unreadable field or unsupported dynamic property aborts the snapshot.
 * This is not a serializer for arbitrary custom item-component state.
 */
export function serializeRecoverableItemStack(stack) {
  if (!stack || typeof stack.typeId !== "string" || !stack.typeId
    || !Number.isSafeInteger(stack.amount) || stack.amount < 1) {
    return { ok: false, reason: "invalid item stack" };
  }

  let lore, canDestroy, canPlaceOn, ids, nameTag, keepOnDeath, lockMode, isStackable;
  try {
    if (typeof stack.getLore !== "function") throw new Error("getLore is unavailable");
    lore = stack.getLore();
    canDestroy = readStringList(stack, "getCanDestroy");
    canPlaceOn = readStringList(stack, "getCanPlaceOn");
    if (typeof stack.getDynamicPropertyIds !== "function") throw new Error("getDynamicPropertyIds is unavailable");
    ids = stack.getDynamicPropertyIds();
    nameTag = stack.nameTag ?? null;
    keepOnDeath = stack.keepOnDeath;
    lockMode = stack.lockMode;
    isStackable = stack.isStackable;
  } catch (error) {
    return { ok: false, reason: "item metadata could not be read: " + (error?.message ?? error) };
  }
  if (!Array.isArray(lore) || !lore.every(line => typeof line === "string")) {
    return { ok: false, reason: "item lore is invalid" };
  }
  if (!Array.isArray(ids)) return { ok: false, reason: "item dynamic property IDs are invalid" };
  if (typeof keepOnDeath !== "boolean") return { ok: false, reason: "item keepOnDeath state is unavailable" };
  if (!SUPPORTED_LOCK_MODES.has(lockMode)) return { ok: false, reason: "unsupported item lock mode" };
  if (typeof isStackable !== "boolean") return { ok: false, reason: "item stackability state is unavailable" };
  if (nameTag !== null && (typeof nameTag !== "string" || nameTag.length > 255)) {
    return { ok: false, reason: "item nameTag is invalid" };
  }
  if (ids.length > 0 && isStackable) {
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
    stack: {
      metadataVersion: 1,
      typeId: stack.typeId,
      amount: stack.amount,
      lore: [...lore],
      nameTag,
      keepOnDeath,
      lockMode,
      canDestroy,
      canPlaceOn,
      dynamicProperties
    }
  };
}

export function restoreRecoverableItemStack(snapshot, ItemStackConstructor) {
  if (!snapshot || snapshot.metadataVersion !== 1
    || typeof snapshot.typeId !== "string"
    || !Number.isSafeInteger(snapshot.amount) || snapshot.amount < 1
    || !Array.isArray(snapshot.lore) || !snapshot.lore.every(line => typeof line === "string")
    || (snapshot.nameTag !== null && (typeof snapshot.nameTag !== "string" || snapshot.nameTag.length > 255))
    || typeof snapshot.keepOnDeath !== "boolean"
    || !SUPPORTED_LOCK_MODES.has(snapshot.lockMode)
    || !Array.isArray(snapshot.canDestroy) || !snapshot.canDestroy.every(value => typeof value === "string")
    || !Array.isArray(snapshot.canPlaceOn) || !snapshot.canPlaceOn.every(value => typeof value === "string")
    || !Array.isArray(snapshot.dynamicProperties)
    || typeof ItemStackConstructor !== "function") {
    throw new TypeError("invalid recoverable item stack snapshot");
  }
  const stack = new ItemStackConstructor(snapshot.typeId, snapshot.amount);
  if (snapshot.dynamicProperties.length > 0 && stack.isStackable === true) {
    throw new Error("cannot restore custom dynamic properties onto a stackable item");
  }
  if (snapshot.lore.length > 0) stack.setLore(snapshot.lore);
  stack.nameTag = snapshot.nameTag ?? undefined;
  stack.keepOnDeath = snapshot.keepOnDeath;
  stack.lockMode = snapshot.lockMode;
  if (typeof stack.setCanDestroy !== "function" || typeof stack.setCanPlaceOn !== "function") {
    throw new Error("required ItemStack adventure restriction APIs are unavailable");
  }
  stack.setCanDestroy(snapshot.canDestroy.length ? [...snapshot.canDestroy] : undefined);
  stack.setCanPlaceOn(snapshot.canPlaceOn.length ? [...snapshot.canPlaceOn] : undefined);
  for (const encoded of snapshot.dynamicProperties) {
    const property = decodeDynamicProperty(encoded);
    stack.setDynamicProperty(property.id, property.value);
  }
  return stack;
}
