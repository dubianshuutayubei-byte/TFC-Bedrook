// Canonical fertilizer definitions mirrored from data/fertilizer-profiles.json.
export const FERTILIZER_PROFILES = Object.freeze({
  "minecraft:bone_meal": Object.freeze({ name: "骨粉", nutrients: Object.freeze({"nitrogen":0,"phosphorus":10,"potassium":0}) }),
  "tfc:compost": Object.freeze({ name: "堆肥", nutrients: Object.freeze({"nitrogen":20,"phosphorus":0,"potassium":20}) }),
  "tfc:wood_ash": Object.freeze({ name: "木灰", nutrients: Object.freeze({"nitrogen":0,"phosphorus":10,"potassium":20}) }),
  "tfc:powder/saltpeter": Object.freeze({ name: "硝石粉末", nutrients: Object.freeze({"nitrogen":10,"phosphorus":0,"potassium":40}) }),
  "tfc:powder/sylvite": Object.freeze({ name: "シルバイト粉末", nutrients: Object.freeze({"nitrogen":0,"phosphorus":0,"potassium":50}) }),
  "tfc:groundcover/guano": Object.freeze({ name: "グアノ", nutrients: Object.freeze({"nitrogen":40,"phosphorus":50,"potassium":10}) }),
  "tfc:shellfish": Object.freeze({ name: "貝類", nutrients: Object.freeze({"nitrogen":0,"phosphorus":15,"potassium":0}) })
});
