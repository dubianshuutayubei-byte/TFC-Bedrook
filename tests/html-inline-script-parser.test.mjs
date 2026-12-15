import test from "node:test";
import assert from "node:assert/strict";
import { extractInlineScripts } from "../tools/html-inline-script-parser.mjs";

test("extracts inline scripts with ordinary and whitespace closing tags", () => {
  const html = `
    <script>const ordinary = true;</script>
    <script type="module">const spaced = true;</script   >
    <script src="external.js"></script>
  `;
  assert.deepEqual(extractInlineScripts(html), [
    "const ordinary = true;",
    "const spaced = true;"
  ]);
});

test("ignores text outside script elements and handles case-insensitive tags", () => {
  const html = "before<SCRIPT>let value = 1;</SCRIPT >after";
  assert.deepEqual(extractInlineScripts(html), ["let value = 1;"]);
});

test("returns an empty array when no inline script exists", () => {
  assert.deepEqual(extractInlineScripts("<p>no script</p>"), []);
});
