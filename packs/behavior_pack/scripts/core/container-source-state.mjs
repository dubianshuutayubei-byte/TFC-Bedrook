/**
 * Strictly decode persisted container source state before any destructive cleanup.
 * Missing data is a valid empty state; malformed or non-object data is not.
 */
export function decodeContainerSourceState(raw) {
  if (raw === undefined) return { ok: true, state: {}, status: "missing" };
  if (typeof raw !== "string") {
    return { ok: false, state: null, status: "invalid", reason: "source state is not a string" };
  }
  try {
    const state = JSON.parse(raw);
    if (!state || typeof state !== "object" || Array.isArray(state)) {
      return { ok: false, state: null, status: "invalid", reason: "source state is not an object" };
    }
    return { ok: true, state, status: "valid" };
  } catch (error) {
    return { ok: false, state: null, status: "invalid", reason: error?.message ?? "invalid JSON" };
  }
}
