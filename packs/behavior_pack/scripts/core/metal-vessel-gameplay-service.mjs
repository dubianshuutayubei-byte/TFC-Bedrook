import { addMetalToCrucibleAt } from "./metal-vessel-runtime-service.mjs";
import { pourCrucibleIntoMoldItemAt, coolMoldItem, extractCooledMoldItem } from "./metal-vessel-item-workflow.mjs";
import { loadCrucibleAt } from "./metal-vessel-runtime-service.mjs";
import { METAL_DATABASE, ALLOY_DATABASE } from "./metal-runtime-data.mjs";

const INPUT_ITEM_METAL = Object.freeze({
 "tfc:heated_copper_ingot":"copper",
 "tfc:heated_tin_ingot":"tin",
 "tfc:heated_bronze_ingot":"bronze"
});
const INPUT_AMOUNT_MB = 100;

export function resolveHeatedIngotInput(stack) {
 if(!stack || typeof stack.typeId!=="string") return {ok:false,reason:"no_held_item"};
 const metalId=INPUT_ITEM_METAL[stack.typeId];
 if(!metalId) return {ok:false,reason:"unsupported_input_item"};
 let temperatureC;
 try { temperatureC=Number(stack.getDynamicProperty("tfc:temperature_c")); }
 catch(error) { return {ok:false,reason:"temperature_read_failed",error}; }
 if(!Number.isFinite(temperatureC)) return {ok:false,reason:"missing_temperature"};
 const metal=METAL_DATABASE.metals.find(entry=>entry.id===metalId);
 if(!metal || temperatureC<metal.meltTemperatureC) return {ok:false,reason:"below_melting_temperature",requiredTemperatureC:metal?.meltTemperatureC};
 return {ok:true,metalId,temperatureC,amountMb:INPUT_AMOUNT_MB};
}

export function addHeldHeatedIngotToCrucible(worldLike,dimensionId,location,stack,capacityMb=1000) {
 const input=resolveHeatedIngotInput(stack);
 if(!input.ok) return input;
 const result=addMetalToCrucibleAt(worldLike,dimensionId,location,{metalId:input.metalId,amountMb:input.amountMb,temperatureC:input.temperatureC},METAL_DATABASE,capacityMb);
 return result.ok?{...result,metalId:input.metalId,consumedItemId:stack.typeId,consumedAmount:1}:result;
}

export function pourHeldMold(worldLike,dimensionId,crucibleLocation,moldStack,amountMb=100,moldCapacityMb=100,nowTick=0) {
 return pourCrucibleIntoMoldItemAt(worldLike,dimensionId,crucibleLocation,moldStack,amountMb,METAL_DATABASE,ALLOY_DATABASE,moldCapacityMb,nowTick);
}
export function coolHeldMold(moldStack,nowTick,ambientTemperatureC=20) {
 return coolMoldItem(moldStack,METAL_DATABASE,nowTick,ambientTemperatureC);
}
export function extractHeldMold(moldStack,ItemStackConstructor,nowTick) {
 return extractCooledMoldItem(moldStack,ItemStackConstructor,nowTick);
}
export function inspectCrucible(worldLike,dimensionId,location) {
 return loadCrucibleAt(worldLike,dimensionId,location);
}
