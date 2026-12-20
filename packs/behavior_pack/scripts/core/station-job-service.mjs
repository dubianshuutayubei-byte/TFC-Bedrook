import { advanceStackFreshness, readStackFreshness } from "./food-stack-service.mjs";

export function isStationJobDue(job, now = Date.now()) {
  return Boolean(job && ["running", "ready_to_claim", "delivering"].includes(job.status)
    && Number.isFinite(job.endsAt) && now >= job.endsAt);
}

export function getPendingStationOutputs(job) {
  if (!job || !job.outputs || typeof job.outputs !== "object") return [];
  const delivered = job.deliveredOutputs ?? {};
  return Object.entries(job.outputs).filter(([id, amount]) =>
    typeof id === "string" && Number.isInteger(amount) && amount > 0 && delivered[id] !== true
  );
}

export function markStationOutputDelivered(job, itemId) {
  if (!job || !Object.hasOwn(job.outputs ?? {}, itemId)) {
    throw new Error(`unknown station output: ${itemId}`);
  }
  return {
    ...job,
    status: "delivering",
    deliveredOutputs: { ...(job.deliveredOutputs ?? {}), [itemId]: true }
  };
}

export function markStationJobRecoverable(job) {
  return { ...job, status: "ready_to_claim" };
}

/** Advance edible inventory stacks to the processing start tick before measuring consumed-input freshness. */
export function advanceStationFoodFreshness(stacks=[],inputs={},foodItemIds=[],nowTick=0,environment={}){
 const foodIds=foodItemIds instanceof Set?foodItemIds:new Set(foodItemIds);
 const advancedStacks=stacks.map(stack=>{
  if(!stack||!foodIds.has(stack.typeId))return {...stack};
  const result=advanceStackFreshness(stack.lore,nowTick,{...environment,baseDecayPerHour:environment.baseDecayPerHour??stack.baseDecayPerHour??0});
  return {...stack,lore:result.lore,freshness:result.food.freshness,spoiled:result.food.spoiled,lastTick:readStackFreshness(result.lore).lastTick};
 });
 let spoiledInput=false;
 for(const [itemId,requiredAmount] of Object.entries(inputs)){
  if(!foodIds.has(itemId)||!Number.isSafeInteger(requiredAmount)||requiredAmount<1)continue;
  let remaining=requiredAmount;
  for(const stack of advancedStacks){
   if(stack?.typeId!==itemId||remaining<=0)continue;
   const available=Number.isSafeInteger(stack.amount)?Math.max(0,stack.amount):0;
   const consumed=Math.min(remaining,available);
   if(consumed<=0)continue;
   if(stack.spoiled===true||Number(stack.freshness)<=0)spoiledInput=true;
   remaining-=consumed;
  }
 }
 return {freshness:calculateStationFoodFreshness(advancedStacks,inputs,foodIds),stacks:advancedStacks,spoiledInput};
}

/** Compute the amount-weighted freshness of only edible inputs consumed by a station job. */
export function calculateStationFoodFreshness(stacks=[],inputs={},foodItemIds=[]){
 const foodIds=foodItemIds instanceof Set?foodItemIds:new Set(foodItemIds);
 let weightedFreshness=0,totalFoodAmount=0;
 for(const [itemId,requiredAmount] of Object.entries(inputs)){
  if(!foodIds.has(itemId))continue;
  if(!Number.isSafeInteger(requiredAmount)||requiredAmount<1)return null;
  let remaining=requiredAmount;
  for(const stack of stacks){
   if(stack?.typeId!==itemId||remaining<=0)continue;
   const available=Number.isSafeInteger(stack.amount)?Math.max(0,stack.amount):0;
   const consumed=Math.min(remaining,available);
   if(consumed===0)continue;
   const rawFreshness=Number(stack.freshness);
   const freshness=Number.isFinite(rawFreshness)?Math.min(100,Math.max(0,rawFreshness)):100;
   weightedFreshness+=freshness*consumed;
   totalFoodAmount+=consumed;
   remaining-=consumed;
  }
  if(remaining>0)return null;
 }
 return totalFoodAmount>0?weightedFreshness/totalFoodAmount:undefined;
}
