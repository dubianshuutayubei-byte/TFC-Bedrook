export const BARREL_CAPACITY_MB = 1000;
export const BARREL_RECIPES = Object.freeze([
 Object.freeze({id:"tfc:jute_fiber",inputType:"tfc:jute",fluidId:"tfc:water",fluidAmount:200,requiredTraits:[],forbiddenTraits:[],outputType:"tfc:jute_fiber",outputItemAmount:1,durationTicks:7200,requiresSeal:true}),
 Object.freeze({id:"tfc:sugar",inputType:"tfc:sugarcane",fluidId:"tfc:water",fluidAmount:600,requiredTraits:[],forbiddenTraits:[],requiresFresh:true,outputType:"minecraft:sugar",outputItemAmount:1,durationTicks:7200,requiresSeal:true}),
 Object.freeze({id:"tfc:tannin_logs",inputType:"items",inputItems:["tfc:wood/log/birch","tfc:wood/wood/birch","tfc:wood/log/chestnut","tfc:wood/wood/chestnut","tfc:wood/log/douglas_fir","tfc:wood/wood/douglas_fir","tfc:wood/log/hickory","tfc:wood/wood/hickory","tfc:wood/log/maple","tfc:wood/wood/maple","tfc:wood/log/oak","tfc:wood/wood/oak","tfc:wood/log/sequoia","tfc:wood/wood/sequoia"],fluidId:"tfc:water",fluidAmount:1000,requiredTraits:[],forbiddenTraits:[],outputFluidId:"tfc:tannin",outputFluidAmount:1000,durationTicks:7200,requiresSeal:true}),
 Object.freeze({id:"tfc:brine_food",inputType:"food",fluidId:"tfc:brine",fluidAmount:125,requiredTraits:[],forbiddenTraits:["brined","pickled"],requiresFresh:true,outputType:"same",outputTrait:"brined",durationTicks:3600,requiresSeal:true}),
 Object.freeze({id:"tfc:pickle_food",inputType:"food",fluidId:"tfc:vinegar",fluidAmount:125,requiredTraits:["brined"],forbiddenTraits:["pickled"],requiresFresh:true,outputType:"same",outputTrait:"pickled",durationTicks:3600,requiresSeal:true}),
 Object.freeze({id:"tfc:curdle_milk",inputType:null,fluidId:"tfc:milk_vinegar",fluidAmount:1,requiredTraits:[],forbiddenTraits:[],outputFluidId:"tfc:curdled_milk",outputFluidAmount:1,durationTicks:14400,requiresSeal:true}),
 Object.freeze({id:"tfc:make_cheese",inputType:null,fluidId:"tfc:curdled_milk",fluidAmount:625,requiredTraits:[],forbiddenTraits:[],outputType:"tfc:cheese",outputItemAmount:1,durationTicks:28800,requiresSeal:true}),
 Object.freeze({id:"tfc:small_prepared_hide",inputType:"tfc:small_scraped_hide",fluidId:"tfc:water",fluidAmount:300,requiredTraits:[],forbiddenTraits:[],outputType:"tfc:small_prepared_hide",outputItemAmount:1,durationTicks:7200,requiresSeal:true}),
 Object.freeze({id:"tfc:medium_prepared_hide",inputType:"tfc:medium_scraped_hide",fluidId:"tfc:water",fluidAmount:400,requiredTraits:[],forbiddenTraits:[],outputType:"tfc:medium_prepared_hide",outputItemAmount:1,durationTicks:7200,requiresSeal:true}),
 Object.freeze({id:"tfc:large_prepared_hide",inputType:"tfc:large_scraped_hide",fluidId:"tfc:water",fluidAmount:500,requiredTraits:[],forbiddenTraits:[],outputType:"tfc:large_prepared_hide",outputItemAmount:1,durationTicks:7200,requiresSeal:true}),
 Object.freeze({id:"tfc:small_leather",inputType:"tfc:small_prepared_hide",fluidId:"tfc:tannin",fluidAmount:300,requiredTraits:[],forbiddenTraits:[],outputType:"minecraft:leather",outputItemAmount:1,durationTicks:7200,requiresSeal:true}),
 Object.freeze({id:"tfc:medium_leather",inputType:"tfc:medium_prepared_hide",fluidId:"tfc:tannin",fluidAmount:400,requiredTraits:[],forbiddenTraits:[],outputType:"minecraft:leather",outputItemAmount:2,durationTicks:7200,requiresSeal:true}),
 Object.freeze({id:"tfc:large_leather",inputType:"tfc:large_prepared_hide",fluidId:"tfc:tannin",fluidAmount:500,requiredTraits:[],forbiddenTraits:[],outputType:"minecraft:leather",outputItemAmount:3,durationTicks:7200,requiresSeal:true}),
 Object.freeze({id:"tfc:soak_papyrus",inputType:"tfc:papyrus",fluidId:"tfc:water",fluidAmount:200,requiredTraits:[],forbiddenTraits:[],outputType:"tfc:soaked_papyrus_strip",outputItemAmount:1,durationTicks:7200,requiresSeal:true})
]);

export function validateBarrelRecipeCatalog(recipes=BARREL_RECIPES) {
 const errors=[],seen=new Set();
 if(!Array.isArray(recipes))return ["recipe catalog must be an array"];
 for(let index=0;index<recipes.length;index++){
  const recipe=recipes[index];
  const at=recipe?.id??`index:${index}`;
  if(!recipe||typeof recipe!=="object"){errors.push(`${at}: recipe must be an object`);continue;}
  if(typeof recipe.id!=="string"||!/^tfc:[a-z0-9_]+$/.test(recipe.id))errors.push(`${at}: invalid recipe id`);
  else if(seen.has(recipe.id))errors.push(`${at}: duplicate recipe id`);
  else seen.add(recipe.id);
  if(typeof recipe.fluidId!=="string"||!/^tfc:[a-z0-9_]+$/.test(recipe.fluidId))errors.push(`${at}: invalid input fluid id`);
  if(!Number.isInteger(recipe.fluidAmount)||recipe.fluidAmount<1||recipe.fluidAmount>BARREL_CAPACITY_MB)errors.push(`${at}: invalid input fluid amount`);
  if(!Number.isInteger(recipe.durationTicks)||recipe.durationTicks<1)errors.push(`${at}: invalid duration`);
  if(recipe.requiresSeal!==true)errors.push(`${at}: sealed recipe must require sealing`);
  if(recipe.inputType!==null&&typeof recipe.inputType!=="string")errors.push(`${at}: invalid input type`);
  if(recipe.inputType==="food"&&!(FOOD_INPUTS instanceof Set))errors.push(`${at}: food input registry unavailable`);
  if(recipe.inputType==="items"&&(!Array.isArray(recipe.inputItems)||recipe.inputItems.length===0||recipe.inputItems.some(id=>typeof id!=="string"||!/^([a-z0-9_.-]+):[a-z0-9_./-]+$/.test(id))))errors.push(`${at}: invalid item input list`);
  const hasItemOutput=typeof recipe.outputType==="string";
  const hasFluidOutput=typeof recipe.outputFluidId==="string";
  if(hasItemOutput===hasFluidOutput)errors.push(`${at}: define exactly one output type`);
  if(hasItemOutput&&recipe.outputType!=="same"&&(!Number.isInteger(recipe.outputItemAmount)||recipe.outputItemAmount<1||recipe.outputItemAmount>64))errors.push(`${at}: invalid item output amount`);
  if(hasFluidOutput&&(!/^tfc:[a-z0-9_]+$/.test(recipe.outputFluidId)||!Number.isInteger(recipe.outputFluidAmount)||recipe.outputFluidAmount<1||recipe.outputFluidAmount>BARREL_CAPACITY_MB))errors.push(`${at}: invalid fluid output`);
  if(recipe.outputType==="same"&&typeof recipe.outputTrait!=="string")errors.push(`${at}: same-item output requires a trait`);
 }
 return errors;
}

const FOOD_INPUTS = new Set([
 "tfc:raw_meat","tfc:fish","tfc:vegetable","tfc:fruit","tfc:beet","tfc:cabbage","tfc:carrot",
 "tfc:garlic","tfc:onion","tfc:squash","tfc:potato","tfc:tomato","tfc:green_beans","tfc:radish",
 "tfc:melon","tfc:barley","tfc:oat","tfc:rye","tfc:rice","tfc:maize","tfc:lentils","tfc:soybean",
 "tfc:peanuts","tfc:cassava","tfc:pumpkin","tfc:green_bell_pepper","tfc:red_bell_pepper","tfc:yellow_bell_pepper","tfc:food/banana","tfc:food/blackberry","tfc:food/blueberry","tfc:food/bunchberry","tfc:food/cherry","tfc:food/cloudberry","tfc:food/cranberry","tfc:food/elderberry","tfc:food/gooseberry","tfc:food/green_apple","tfc:food/lemon","tfc:food/olive","tfc:food/orange","tfc:food/peach","tfc:food/plum","tfc:food/raspberry","tfc:food/red_apple","tfc:food/snowberry","tfc:food/strawberry","tfc:food/wintergreen_berry","tfc:shellfish"
]);
const FLUID_MIXES = Object.freeze([
 Object.freeze({primary:"tfc:salt_water",added:"tfc:vinegar",primaryAmount:9,addedAmount:1,output:"tfc:brine",outputAmount:10}),
 Object.freeze({primary:"tfc:milk",added:"tfc:vinegar",primaryAmount:9,addedAmount:1,output:"tfc:milk_vinegar",outputAmount:10})
]);

function cleanTraits(value) {
 return [...new Set((Array.isArray(value)?value:[]).filter(x=>typeof x==="string"&&/^[a-z_]{1,40}$/.test(x)))].slice(0,16);
}
function cleanItem(item) {
 if(!item||typeof item.id!=="string"||!item.id.includes(":"))return null;
 const amount=Number(item.amount);
 if(!Number.isInteger(amount)||amount<1||amount>64)return null;
 const freshness=Number(item.freshness),freshnessTick=Number(item.freshnessTick);
 return {id:item.id,amount,traits:cleanTraits(item.traits),freshness:Number.isFinite(freshness)?Math.max(0,Math.min(100,freshness)):100,freshnessTick:Number.isFinite(freshnessTick)&&freshnessTick>=0?Math.floor(freshnessTick):null};
}
export function createBarrelState(input={}) {
 const fluidId=typeof input.fluidId==="string"&&input.fluidId.includes(":")?input.fluidId:null;
 const fluidAmount=Number.isInteger(input.fluidAmount)?Math.max(0,Math.min(BARREL_CAPACITY_MB,input.fluidAmount)):0;
 const job=input.job&&typeof input.job.recipeId==="string"&&Number.isFinite(input.job.endsAtTick)?{
  recipeId:input.job.recipeId,endsAtTick:Math.max(0,input.job.endsAtTick)
 }:null;
 return {item:cleanItem(input.item),fluidId:fluidAmount>0?fluidId:null,fluidAmount:fluidId?fluidAmount:0,sealed:input.sealed===true,job,output:cleanItem(input.output)};
}
export function addBarrelItem(input,item) {
 const state=createBarrelState(input),normalized=cleanItem(item);
 if(state.sealed)return {ok:false,reason:"sealed",state};
 if(state.job)return {ok:false,reason:"processing",state};
 if(state.output)return {ok:false,reason:"output_waiting",state};
 if(!normalized)return {ok:false,reason:"invalid_item",state};
 if(state.item){
  if(state.item.id!==normalized.id||JSON.stringify(state.item.traits)!==JSON.stringify(normalized.traits))return {ok:false,reason:"occupied",state};
  if(state.item.amount+normalized.amount>64)return {ok:false,reason:"full",state};
  const combinedAmount=state.item.amount+normalized.amount;
  state.item.freshness=(state.item.freshness*state.item.amount+normalized.freshness*normalized.amount)/combinedAmount;
  state.item.freshnessTick=Math.max(state.item.freshnessTick??0,normalized.freshnessTick??0);
  state.item.amount=combinedAmount;
 }else state.item=normalized;
 return {ok:true,state};
}
export function removeBarrelItem(input) {
 const state=createBarrelState(input);
 if(state.sealed)return {ok:false,reason:"sealed",state};
 if(state.job)return {ok:false,reason:"processing",state};
 if(!state.item)return {ok:false,reason:"empty",state};
 const item=state.item;state.item=null;
 return {ok:true,item,state};
}
export function addBarrelFluid(input,fluidId,amount) {
 const state=createBarrelState(input);
 if(state.sealed)return {ok:false,reason:"sealed",state};
 if(state.job)return {ok:false,reason:"processing",state};
 if(state.output)return {ok:false,reason:"output_waiting",state};
 if(typeof fluidId!=="string"||!fluidId.includes(":")||!Number.isInteger(amount)||amount<1)return {ok:false,reason:"invalid_fluid",state};
 if(state.fluidId&&state.fluidId!==fluidId){
  const mix=FLUID_MIXES.find(entry=>(entry.primary===state.fluidId&&entry.added===fluidId)||(entry.added===state.fluidId&&entry.primary===fluidId));
  if(!mix)return {ok:false,reason:"different_fluid",state};
  const primaryAmount=state.fluidId===mix.primary?state.fluidAmount:amount;
  const addedAmount=state.fluidId===mix.added?state.fluidAmount:amount;
  if(primaryAmount%mix.primaryAmount!==0||addedAmount!==primaryAmount/mix.primaryAmount*mix.addedAmount)return {ok:false,reason:"ratio",state};
  const multiplier=primaryAmount/mix.primaryAmount;
  const outputAmount=multiplier*mix.outputAmount;
  if(outputAmount>BARREL_CAPACITY_MB)return {ok:false,reason:"full",state};
  state.fluidId=mix.output;state.fluidAmount=outputAmount;
  return {ok:true,state,mixed:true,remainingAmount:0};
 }
 if(state.fluidAmount+amount>BARREL_CAPACITY_MB)return {ok:false,reason:"full",state};
 state.fluidId=fluidId;state.fluidAmount+=amount;
 return {ok:true,state};
}
export function toggleBarrelSeal(input) {
 const state=createBarrelState(input);
 if(state.sealed){
  // TFC sealed recipes lose all progress when the barrel is opened.
  // Keep the ingredients, but discard the in-progress timer.
  state.job=null;
  if(state.item?.traits.includes("preserved_in_vinegar"))state.item.traits=state.item.traits.filter(trait=>trait!=="preserved_in_vinegar");
  if(state.output?.traits.includes("preserved_in_vinegar"))state.output.traits=state.output.traits.filter(trait=>trait!=="preserved_in_vinegar");
  state.sealed=false;
 }else{
  state.sealed=true;
  // TFC's preserved_in_vinegar recipe is an on-seal modifier, not a timed output.
  if(state.item&&FOOD_INPUTS.has(state.item.id)&&state.item.freshness>0&&
     state.item.traits.includes("pickled")&&!state.item.traits.includes("preserved_in_vinegar")&&
     state.fluidId==="tfc:vinegar"&&state.fluidAmount>=125){
    state.item.traits=cleanTraits([...state.item.traits,"preserved_in_vinegar"]);
  }
 }
 return {ok:true,state,interrupted:!state.sealed&&Boolean(createBarrelState(input).job)};
}
export function findBarrelRecipe(input) {
 const state=createBarrelState(input);
 return BARREL_RECIPES.find(recipe=>{
  if(recipe.inputType===null&&state.item)return false;
  if(recipe.inputType!==null){
   if(!state.item)return false;
   if(recipe.inputType==="items"){
    if(!recipe.inputItems.includes(state.item.id))return false;
   }else if(recipe.inputType==="food"){
    if(!FOOD_INPUTS.has(state.item.id))return false;
   }else if(state.item.id!==recipe.inputType)return false;
   if(!recipe.requiredTraits.every(t=>state.item.traits.includes(t))||!recipe.forbiddenTraits.every(t=>!state.item.traits.includes(t)))return false;
   if(recipe.requiresFresh&&state.item.freshness<=0)return false;
  }
  return state.fluidId===recipe.fluidId&&state.fluidAmount>=recipe.fluidAmount;
 })??null;
}
export function startBarrelJob(input,nowTick) {
 const state=createBarrelState(input),now=Number(nowTick);
 if(!Number.isFinite(now)||now<0)return {ok:false,reason:"invalid_time",state};
 if(!state.sealed)return {ok:false,reason:"unsealed",state};
 if(state.job)return {ok:false,reason:"processing",state};
 if(state.output)return {ok:false,reason:"output_waiting",state};
 const recipe=findBarrelRecipe(state);
 if(!recipe)return {ok:false,reason:"no_recipe",state};
 state.job={recipeId:recipe.id,endsAtTick:Math.floor(now)+recipe.durationTicks};
 return {ok:true,state,recipe};
}
export function advanceBarrelState(input,nowTick) {
 const state=createBarrelState(input),now=Number(nowTick);
 // Defensive migration for old or malformed saves: sealed work cannot progress while open.
 if(!state.sealed&&state.job)return {...state,job:null};
 if(!state.job||!Number.isFinite(now)||now<state.job.endsAtTick)return state;
 const recipe=BARREL_RECIPES.find(r=>r.id===state.job.recipeId);
 if(!recipe)return {...state,job:null};
 const sourceItem=state.item?{...state.item,traits:[...state.item.traits]}:null;
 const fluidMultiplier=recipe.fluidId===null?Infinity:Math.floor(state.fluidAmount/recipe.fluidAmount);
 const itemMultiplier=recipe.inputType===null?Infinity:Math.floor((state.item?.amount??0)/(recipe.inputItemAmount??1));
 const multiplier=Math.min(fluidMultiplier,itemMultiplier);
 if(multiplier<1)return {...state,job:null};
 if(recipe.inputType!==null&&state.item){
  const used=multiplier*(recipe.inputItemAmount??1);
  if(state.item.amount>used)state.item.amount-=used;else state.item=null;
 }
 const remainingFluid=recipe.fluidId===null?state.fluidAmount:state.fluidAmount-multiplier*recipe.fluidAmount;
 if(recipe.outputFluidId){
  state.fluidId=recipe.outputFluidId;
  state.fluidAmount=Math.min(BARREL_CAPACITY_MB,multiplier*recipe.outputFluidAmount);
 }else{
  state.fluidAmount=remainingFluid;
  if(state.fluidAmount===0)state.fluidId=null;
 }
 if(recipe.outputType==="same"){
  const outputTraits=[...sourceItem.traits,recipe.outputTrait];
  state.output={...sourceItem,amount:multiplier*(recipe.outputItemAmount??1),traits:cleanTraits(outputTraits)};
 }else if(recipe.outputType){
  state.output={id:recipe.outputType,amount:multiplier*(recipe.outputItemAmount??1),traits:[],freshness:100};
 }
 state.job=null;
 return state;
}
export function collectBarrelOutput(input) {
 const state=createBarrelState(input);
 if(!state.output)return {ok:false,reason:"no_output",state};
 const output=state.output;state.output=null;
 if(!state.item&&!state.fluidId)state.sealed=false;
 return {ok:true,output,state};
}
export function collectBarrelFluid(input) {
 const state=createBarrelState(input);
 if(!state.fluidId||state.fluidAmount<1)return {ok:false,reason:"no_fluid",state};
 if(state.sealed||state.job)return {ok:false,reason:state.job?"processing":"sealed",state};
 const fluid={id:state.fluidId,amount:state.fluidAmount};
 state.fluidId=null;state.fluidAmount=0;
 return {ok:true,fluid,state};
}
