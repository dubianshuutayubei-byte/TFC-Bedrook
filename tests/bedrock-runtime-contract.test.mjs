import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
const read=p=>fs.readFileSync(path.join(root,p),"utf8");
test("Bedrock entrypoint wires player lifecycle, scheduled needs and script-event menu",()=>{
 const source=read("packs/behavior_pack/scripts/main.js");
 assert.match(source,/world\.afterEvents\.playerSpawn\.subscribe\(/);
 assert.match(source,/system\.runInterval\(/);
 assert.match(source,/system\.afterEvents\.scriptEventReceive\.subscribe\(/);
 assert.match(source,/getDynamicProperty\(PLAYER_STATE_KEY\)/);
 assert.match(source,/setDynamicProperty\(PLAYER_STATE_KEY/);
});
test("gameplay runtime registers its event-driven interaction hooks",()=>{
 const source=read("packs/behavior_pack/scripts/gameplay-runtime.js");
 assert.match(source,/export function initializeGameplay\s*\(/);
 assert.match(source,/world\.afterEvents/);
 assert.match(source,/system\.runInterval\(/);
 assert.match(source,/ItemStack/);
});
test("runtime source imports only manifest-declared Minecraft modules",()=>{
 const manifest=JSON.parse(read("packs/behavior_pack/manifest.json"));
 const declared=new Set((manifest.dependencies??[]).map(x=>x.module_name).filter(Boolean));
 const source=read("packs/behavior_pack/scripts/main.js")+"\n"+read("packs/behavior_pack/scripts/gameplay-runtime.js");
 for(const match of source.matchAll(/from\s*["'](@minecraft\/[^"']+)["']/g))assert.ok(declared.has(match[1]),"undeclared runtime API: "+match[1]);
});
