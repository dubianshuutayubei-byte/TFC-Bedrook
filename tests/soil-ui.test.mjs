import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const runtime=readFileSync(join(root,"packs/behavior_pack/scripts/gameplay-runtime.js"),"utf8");
test("soil status UI displays substrate, TFC fertility class and ambient temperature",()=>{
 assert.match(runtime,/title\("土壌状態"\)/);
 assert.match(runtime,/soilNames=\{loam:"壌土",silt:"シルト",clay:"粘土質"\}/);
 assert.match(runtime,/fertilityNames=\{entisol:"エンティソル"/);
 assert.match(runtime,/temperatureAt\(block\.dimension,block\.location\)\.toFixed\(1\)/);
 assert.match(runtime,/annualRainfallMm==null\?"未設定":Math\.round\(soil\.annualRainfallMm\)/);
 assert.match(runtime,/雨量季節変動/);
 assert.match(runtime,/骨粉・堆肥・木灰・硝石粉末・シルバイト粉末・グアノ・貝類を持って操作すると/);
 assert.match(runtime,/FERTILIZER_PROFILES\[held\?\.typeId\]/);
});
