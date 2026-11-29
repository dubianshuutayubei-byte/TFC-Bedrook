import { createPlayerState, advancePlayerNeeds, serializePlayerState, deserializePlayerState } from "./core/player-state-service.mjs";
import { createSoilState, advanceSoilHydration } from "./core/agriculture-service.mjs";
import { calculateTemperatureC, getTfcCalendarDate } from "./core/climate-service.mjs";
import { findMatchingAlloys } from "./core/metal-service.mjs";

export function runRuntimeSelfTests(){
 const results=[];
 const check=(name,fn)=>{try{if(fn()!==true)throw new Error("assertion returned false");results.push({name,ok:true});}catch(error){results.push({name,ok:false,error:String(error?.message??error)});}};
 check("player state serialization",()=>{const state=createPlayerState({hydration:75});return deserializePlayerState(serializePlayerState(state)).hydration===75;});
 check("needs decrease during active play",()=>advancePlayerNeeds(createPlayerState(),24000,24000).hydration<100);
 check("soil hydration clamps to 0..100",()=>{const soil=advanceSoilHydration(createSoilState({hydration:95}),1,{rainfallMm:20});return soil.hydration===100;});
 check("climate calculation returns finite temperature",()=>Number.isFinite(calculateTemperatureC({meanAnnualTempC:12,dayOfYear:24,elevationM:100})));
 check("TFC calendar date is in valid range",()=>{const date=getTfcCalendarDate(95);return date.monthIndex===11&&date.dayOfMonth===8;});
 check("alloy lookup returns an array",()=>Array.isArray(findMatchingAlloys({copper:0},{recipes:[]})));
 return results;
}
