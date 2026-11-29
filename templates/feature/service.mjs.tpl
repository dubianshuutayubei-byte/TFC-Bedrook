// Pure game logic for <feature>. Keep Bedrock API calls out of this module.

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export function create<Feature>State(input = {}) {
  return {
    // TODO: define normalized, serializable state fields.
    progress: clamp(Number.isFinite(Number(input.progress)) ? Number(input.progress) : 0, 0, 100)
  };
}

export function advance<Feature>(input = {}, amount = 0) {
  const state = create<Feature>State(input);
  const delta = Number.isFinite(Number(amount)) ? Number(amount) : 0;
  state.progress = clamp(state.progress + delta, 0, 100);
  return state;
}
