import { advanceFoodDecay, ticksToHours } from "./food-service.mjs";

const MARKER_PREFIX="§0TFCFRESH:";
const VISIBLE_PREFIX="鮮度: ";
const BARREL_TRAIT_MARKER="§0TFCBARRELTRAITS:";
export function readStackPreservation(lore=[]){
 const marker=(Array.isArray(lore)?lore:[]).find(line=>typeof line==="string"&&line.startsWith(BARREL_TRAIT_MARKER));
 if(!marker)return "none";
 try{
  const traits=JSON.parse(marker.slice(BARREL_TRAIT_MARKER.length));
  if(!Array.isArray(traits))return "none";
  if(traits.includes("pickled")||traits.includes("preserved_in_vinegar"))return "pickled";
  if(traits.includes("brined"))return "salted";
 }catch{}
 return "none";
}

export function readStackFreshness(lore=[]){
 const marker=(Array.isArray(lore)?lore:[]).find(line=>typeof line==="string"&&line.startsWith(MARKER_PREFIX));
 if(!marker)return{freshness:100,lastTick:undefined};
 const match=marker.slice(MARKER_PREFIX.length).match(/^(\d+(?:\.\d+)?):(\d+)$/);
 if(!match)return{freshness:100,lastTick:undefined};
 const freshness=Number(match[1]),lastTick=Number(match[2]);
 if(!Number.isFinite(freshness)||!Number.isFinite(lastTick))return{freshness:100,lastTick:undefined};
 return{freshness:Math.min(100,Math.max(0,freshness)),lastTick:Math.max(0,lastTick)};
}

export function writeStackFreshness(lore=[],freshness=100,lastTick=0){
 const base=(Array.isArray(lore)?lore:[]).filter(line=>typeof line==="string"&&!line.startsWith(MARKER_PREFIX)&&!line.startsWith(VISIBLE_PREFIX));
 const rawFreshness=Number(freshness),rawTick=Number(lastTick);
 const safeFreshness=Number.isFinite(rawFreshness)?Math.min(100,Math.max(0,rawFreshness)):100;
 const safeTick=Number.isFinite(rawTick)?Math.max(0,Math.floor(rawTick)):0;
 return [...base, VISIBLE_PREFIX+Math.round(safeFreshness)+"%", MARKER_PREFIX+safeFreshness+":"+safeTick];
}

export function advanceStackFreshness(lore,nowTick,environment={}){
 const previous=readStackFreshness(lore);
 const requestedTick=Math.max(0,Math.floor(Number(nowTick)||0));
 const tick=previous.lastTick===undefined?requestedTick:Math.max(previous.lastTick,requestedTick);
 const elapsedTicks=previous.lastTick===undefined?0:tick-previous.lastTick;
 const food=advanceFoodDecay({id:"stack_food",freshness:previous.freshness,preservation:readStackPreservation(lore)},ticksToHours(elapsedTicks),environment);
 return{food,lore:writeStackFreshness(lore,food.freshness,tick),elapsedTicks};
}

/** Copy the same advanced freshness metadata to both halves of a custom split. */
export function copyStackFreshnessForSplit(lore,nowTick,environment={}){
 const advanced=advanceStackFreshness(lore,nowTick,environment);
 return{firstLore:[...advanced.lore],secondLore:[...advanced.lore],freshness:advanced.food.freshness,lastTick:readStackFreshness(advanced.lore).lastTick};
}
/** Reconcile compatible stacks without allowing freshness to be reset by merging. */
export function mergeStackFreshness(loreA,amountA,loreB,amountB,nowTick,environment={}){
 if(!Number.isSafeInteger(amountA)||amountA<1||!Number.isSafeInteger(amountB)||amountB<1)return{ok:false,reason:"invalid_amount"};
 if(readStackPreservation(loreA)!==readStackPreservation(loreB))return{ok:false,reason:"different_preservation"};
 const first=advanceStackFreshness(loreA,nowTick,environment),second=advanceStackFreshness(loreB,nowTick,environment);
 // Never let an expired stack regain freshness by merging it with a fresh one.
 if(first.food.spoiled||second.food.spoiled)return{ok:false,reason:"spoiled_food"};
 const freshness=(first.food.freshness*amountA+second.food.freshness*amountB)/(amountA+amountB);
 const tick=Math.max(readStackFreshness(first.lore).lastTick??0,readStackFreshness(second.lore).lastTick??0);
 return{ok:true,freshness,lore:writeStackFreshness(first.lore,freshness,tick)};
}
