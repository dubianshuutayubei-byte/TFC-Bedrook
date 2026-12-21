import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const runtime = readFileSync(
  new URL("../packs/behavior_pack/scripts/gameplay-runtime.js", import.meta.url),
  "utf8"
);

test("every existing wild-crop position counts toward the patch cap, even when species differ", () => {
  const match = runtime.match(/if\(existingWildCrop\)\{([\s\S]*?)\n   \}/);
  assert.ok(match, "existing wild-crop handling must remain explicit");
  const body = match[1];
  assert.match(body, /patchPlaced\+\+/);
  assert.match(body, /patchSpecies\.adoptExisting\(existingCropId\)/);
  assert.ok(
    body.indexOf("patchPlaced++") < body.indexOf("patchSpecies.adoptExisting"),
    "count the occupied position independently of whether the species lock accepts it"
  );
});
