/**
 * Build a complete crop-harvest inventory delivery plan without mutating slots.
 * Slot records are snapshots: { typeId, amount, maxAmount, hasLore } or null.
 */
export function planCropOutputDelivery(slots, outputs, maxStackSizes = {}) {
  if (!Array.isArray(slots) || !Array.isArray(outputs) || !maxStackSizes || typeof maxStackSizes !== "object") {
    return { ok: false, reason: "invalid_input", operations: [] };
  }

  const plans = new Map();
  for (const output of outputs) {
    if (!Array.isArray(output) || output.length !== 2 || typeof output[0] !== "string" || !output[0]) {
      return { ok: false, reason: "invalid_output", operations: [] };
    }
    const [id, requested] = output;
    if (!Number.isSafeInteger(requested) || requested < 1) {
      return { ok: false, reason: "invalid_output_amount", operations: [] };
    }
    let remaining = requested;

    for (let index = 0; index < slots.length && remaining > 0; index++) {
      const stack = slots[index];
      if (!stack || stack.typeId !== id || stack.hasLore === true) continue;
      const previous = plans.get(index);
      const current = previous?.amount ?? stack.amount;
      const maxAmount = stack.maxAmount;
      if (!Number.isSafeInteger(maxAmount) || maxAmount < 1
        || !Number.isSafeInteger(current) || current < 1 || current > maxAmount) {
        return { ok: false, reason: "invalid_existing_stack", operations: [] };
      }
      const amount = Math.min(maxAmount - current, remaining);
      if (amount > 0) {
        plans.set(index, {
          kind: "existing",
          index,
          amount: current + amount,
          originalAmount: previous?.originalAmount ?? stack.amount
        });
        remaining -= amount;
      }
    }

    const maxAmount = maxStackSizes[id];
    if (!Number.isSafeInteger(maxAmount) || maxAmount < 1) {
      return { ok: false, reason: "invalid_max_stack_size", operations: [] };
    }
    for (let index = 0; index < slots.length && remaining > 0; index++) {
      if (slots[index] !== null && slots[index] !== undefined) continue;
      if (plans.has(index)) continue;
      const amount = Math.min(maxAmount, remaining);
      plans.set(index, { kind: "new", index, id, amount });
      remaining -= amount;
    }
    if (remaining > 0) return { ok: false, reason: "insufficient_space", operations: [] };
  }

  return { ok: true, reason: null, operations: [...plans.values()] };
}
