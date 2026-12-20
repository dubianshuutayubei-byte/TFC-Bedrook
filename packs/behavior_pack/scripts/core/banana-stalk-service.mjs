export const BANANA_STALK_STAGE_COUNT = 3;
export const BANANA_STALK_MIN_SEGMENT_HEIGHT = 2;
export const BANANA_STALK_MAX_SEGMENT_HEIGHT = 3;

const isInteger = value => Number.isInteger(value);
const normalizeOrigin = origin => origin && ["x","y","z"].every(key => isInteger(origin[key]))
  ? { x: origin.x, y: origin.y, z: origin.z }
  : null;

export function createBananaStalkPlacementPlan(input = {}) {
  const origin = normalizeOrigin(input.origin);
  const heights = input.segmentHeights;
  if (!origin || !Array.isArray(heights) || heights.length !== BANANA_STALK_STAGE_COUNT ||
      heights.some(height => !isInteger(height) || height < BANANA_STALK_MIN_SEGMENT_HEIGHT || height > BANANA_STALK_MAX_SEGMENT_HEIGHT)) {
    return { valid: false, reason: "invalid_input", positions: [] };
  }

  const positions = [];
  let y = origin.y;
  for (let stage = 0; stage < BANANA_STALK_STAGE_COUNT; stage++) {
    const segmentHeight = heights[stage];
    for (let offset = 0; offset < segmentHeight; offset++) {
      positions.push({
        x: origin.x, y: y + offset, z: origin.z,
        stage, segmentOffset: offset,
        role: stage === 0 ? "root" : stage === 1 ? "middle" : "top",
        isVisualTop: stage === 2 && offset === segmentHeight - 1
      });
    }
    y += segmentHeight;
  }
  return { valid: true, reason: null, origin, totalHeight: y - origin.y, positions };
}

export function evaluateBananaStalkPlacement(input = {}) {
  const plan = input.plan;
  if (!plan?.valid || !Array.isArray(plan.positions) || !plan.positions.length) {
    return { canPlace: false, reason: "invalid_plan", checkedPositions: 0 };
  }
  if (input.soilSupported !== true) {
    return { canPlace: false, reason: input.soilSupported === false ? "unsupported_soil" : "unknown_soil", checkedPositions: 0 };
  }
  if (!Array.isArray(input.replaceablePositions)) {
    return { canPlace: false, reason: "unknown_space", checkedPositions: 0 };
  }
  const replaceable = new Set(input.replaceablePositions
    .filter(position => position && ["x","y","z"].every(key => isInteger(position[key])))
    .map(position => position.x + "," + position.y + "," + position.z));
  for (const position of plan.positions) {
    if (!replaceable.has(position.x + "," + position.y + "," + position.z)) {
      return { canPlace: false, reason: "blocked_space", blockedAt: { x: position.x, y: position.y, z: position.z }, checkedPositions: plan.positions.length };
    }
  }
  return { canPlace: true, reason: null, checkedPositions: plan.positions.length };
}

export function createBananaStalkStateSyncPlan(input = {}) {
  const plan = input.plan;
  const lifecycle = input.lifecycle ?? "healthy";
  const bunchStage = input.bunchStage ?? "none";
  const fruitCount = input.fruitCount ?? 0;
  if (!plan?.valid || !Array.isArray(plan.positions) ||
      !["dormant","healthy","flowering","fruiting"].includes(lifecycle) ||
      !["none","developing","flowering","ripe"].includes(bunchStage) ||
      !isInteger(fruitCount) || fruitCount < 0 || fruitCount > 64) return null;

  return plan.positions.map(position => ({
    x: position.x, y: position.y, z: position.z,
    states: {
      "tfc:banana_stage": position.stage,
      "tfc:lifecycle": lifecycle,
      "tfc:banana_bunch_stage": position.isVisualTop ? bunchStage : "none",
      "tfc:fruit_count": position.isVisualTop ? fruitCount : 0
    }
  }));
}


export function resolveBananaStalkSegments(input = {}) {
  const segments = input.segments;
  if (!Array.isArray(segments) || segments.length < 2 || segments.length > 9) {
    return { valid: false, reason: "invalid_segment_count", positions: [] };
  }
  const normalized = segments.map(segment => ({
    x: segment?.x, y: segment?.y, z: segment?.z,
    typeId: segment?.typeId, stage: segment?.stage
  })).sort((a, b) => a.y - b.y);
  const first = normalized[0];
  if (!first || ![first.x, first.y, first.z].every(isInteger) ||
      normalized.some((segment, index) =>
        ![segment.x, segment.y, segment.z].every(isInteger) ||
        segment.x !== first.x || segment.z !== first.z ||
        segment.typeId !== "tfc:plant/banana_plant" ||
        !isInteger(segment.stage) || segment.stage < 0 || segment.stage > 2 ||
        (index > 0 && segment.y !== normalized[index - 1].y + 1) ||
        (index > 0 && segment.stage < normalized[index - 1].stage))) {
    return { valid: false, reason: "disconnected_or_invalid_segment", positions: [] };
  }
  if (normalized[0].stage !== 0 || normalized[normalized.length - 1].stage !== 2 ||
      normalized.slice(1, -1).some(segment => segment.stage !== 1)) {
    return { valid: false, reason: "invalid_stage_sequence", positions: [] };
  }
  return {
    valid: true,
    reason: null,
    positions: normalized.map(({ x, y, z, stage }) => ({ x, y, z, stage }))
  };
}

export function createBananaStalkDeathSyncPlan(input = {}) {
  const resolved = resolveBananaStalkSegments(input);
  if (!resolved.valid) return null;
  return resolved.positions.map(position => ({
    x: position.x, y: position.y, z: position.z,
    states: {
      "tfc:banana_stage": position.stage,
      "tfc:banana_dead": true,
      "tfc:lifecycle": "dormant",
      "tfc:banana_bunch_stage": "none",
      "tfc:fruit_count": 0
    }
  }));
}
