const ALLOWED_KINDS = new Set(["crucible", "mold"]);
const MAX_KEY_LENGTH = 128;

export function createMetalVesselStorageKey(dimensionId, location, kind) {
  if (typeof dimensionId !== "string" || !/^[a-z0-9_.-]+:[a-z0-9_./-]+$/i.test(dimensionId)) {
    throw new TypeError("a valid namespaced dimension id is required");
  }
  if (!ALLOWED_KINDS.has(kind)) throw new TypeError("kind must be crucible or mold");
  if (!location || typeof location !== "object" || Array.isArray(location)) {
    throw new TypeError("block location is required");
  }
  const coordinates = ["x", "y", "z"].map(axis => {
    const value = location[axis];
    if (typeof value !== "number" || !Number.isFinite(value)) throw new TypeError(`location.${axis} must be finite`);
    return Math.floor(value);
  });
  const key = `${dimensionId}:${coordinates.join(",")}:${kind}`;
  if (key.length > MAX_KEY_LENGTH) throw new RangeError("metal vessel storage key exceeds 128 characters");
  return key;
}
