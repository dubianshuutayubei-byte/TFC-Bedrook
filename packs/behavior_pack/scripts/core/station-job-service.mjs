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
