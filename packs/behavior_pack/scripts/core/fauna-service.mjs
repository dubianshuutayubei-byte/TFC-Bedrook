const clamp=(v,min,max)=>Math.min(max,Math.max(min,v));
const finiteOr=(v,f)=>Number.isFinite(Number(v))?Number(v):f;
const TFC_MONTHS=Object.freeze(["january","february","march","april","may","june","july","august","september","october","november","december"]);
export function tfcMonthFromDay(day,daysPerMonth=8){const days=Math.max(0,Math.floor(finiteOr(day,0))),monthLength=Math.max(1,Math.floor(finiteOr(daysPerMonth,8)));return TFC_MONTHS[Math.floor((days%(monthLength*TFC_MONTHS.length))/monthLength)];}
export function createAnimalState(i={}){return{species:i.species??"unknown",sex:i.sex??"unknown",ageDays:Math.max(0,finiteOr(i.ageDays,0)),familiarity:clamp(finiteOr(i.familiarity,0),0,100),pregnancyDays:Math.max(0,finiteOr(i.pregnancyDays,0)),pregnancyOffspringSpecies:i.pregnancyOffspringSpecies??null,pregnancyOffspringEntityType:i.pregnancyOffspringEntityType??null,health:clamp(finiteOr(i.health,100),0,100),hunger:clamp(finiteOr(i.hunger,0),0,100),thirst:clamp(finiteOr(i.thirst,0),0,100),lastProductAt:Math.max(0,finiteOr(i.lastProductAt,0)),hasProduced:i.hasProduced===undefined?Number(i.lastProductAt)>0:Boolean(i.hasProduced),lastEggAt:finiteOr(i.lastEggAt,-1),lastBreedAt:finiteOr(i.lastBreedAt,-1),lifeStage:i.lifeStage??"unknown",uses:Math.max(0,Math.floor(finiteOr(i.uses,0))),fertilized:Boolean(i.fertilized),lastFedDay:finiteOr(i.lastFedDay,-1),lastFedAt:finiteOr(i.lastFedAt,finiteOr(i.lastFedDay,-1)),lastFamiliarityDecay:finiteOr(i.lastFamiliarityDecay,-1),oldDay:finiteOr(i.oldDay,-1),birthsRemaining:Math.max(0,Math.floor(finiteOr(i.birthsRemaining,0))),birthsTotal:Math.max(0,Math.floor(finiteOr(i.birthsTotal,0))),lastAgeUpdateAt:finiteOr(i.lastAgeUpdateAt,-1),lifespanDays:Number.isFinite(Number(i.lifespanDays))&&Number(i.lifespanDays)>0?Number(i.lifespanDays):null,isAlive:i.isAlive!==false,deathReason:i.deathReason??null};}
export function initializeAnimalLifeStage(input={}, {isBaby=false,adultAgeDays=null,maxUses=Infinity,currentDay=null}={}){const hasSavedAge=input.ageDays!==undefined&&input.ageDays!==null&&Number.isFinite(Number(input.ageDays));const state=createAnimalState(input);if(!state.isAlive){state.health=0;state.lifeStage="dead";state.deathReason=state.deathReason??"unknown";return state;}const maturity=Number(adultAgeDays);const hasMaturity=Number.isFinite(maturity)&&maturity>=0;if(!hasSavedAge){state.ageDays=isBaby?0:(hasMaturity?maturity:0);state.lifeStage=isBaby?"juvenile":"adult";}else if(input.lifeStage==="juvenile"){if(hasMaturity){if(state.ageDays>=maturity&&!isBaby)state.lifeStage="adult";}else if(!isBaby)state.lifeStage="adult";}else if(input.lifeStage==="unknown"||input.lifeStage==null){state.lifeStage=isBaby?"juvenile":"adult";if(!isBaby&&state.ageDays===0&&hasMaturity)state.ageDays=maturity;}if(currentDay!==null&&currentDay!==undefined&&Number.isFinite(Number(currentDay))){if(state.lastAgeUpdateAt<0)state.lastAgeUpdateAt=Number(currentDay);if(state.lastBreedAt<0)state.lastBreedAt=Number(currentDay);}if(state.oldDay>=0&&currentDay!==null&&currentDay!==undefined&&Number(currentDay)>state.oldDay)state.lifeStage="old";return state;}
const FOREST_RANK={none:0,sparse:1,edge:2,normal:3,old_growth:4};
export function evaluateHabitat(p,e){
 const failures=[],missing=[];
 const check=(profileKey,environmentKey,condition,fail)=>{if(p[profileKey]===undefined||p[profileKey]===null)return;if(e[environmentKey]===undefined||e[environmentKey]===null){missing.push(environmentKey);return;}if(condition(e[environmentKey]))failures.push(fail);};
 check("minTemperatureC","temperatureC",v=>v<p.minTemperatureC,"temperature_low");
 check("maxTemperatureC","temperatureC",v=>v>p.maxTemperatureC,"temperature_high");
 check("minRainfall","rainfall",v=>v<p.minRainfall,"rainfall_low");
 check("maxRainfall","rainfall",v=>v>p.maxRainfall,"rainfall_high");
 // TFC ClimatePlacement.ignoreRivers() evaluates the groundwater bounds against average rainfall.
 const moistureKey=p.ignoreRivers===true?"rainfall":"groundwater";
 const moistureLabel=p.ignoreRivers===true?"rainfall":"groundwater";
 check("minGroundwater",moistureKey,v=>v<p.minGroundwater,moistureLabel+"_low");
 check("maxGroundwater",moistureKey,v=>v>p.maxGroundwater,moistureLabel+"_high");
 check("belowSeaLevel","belowSeaLevel",v=>v<p.belowSeaLevel,"water_too_shallow");
 check("maxBrightness","brightness",v=>v>p.maxBrightness,"brightness_high");
 const minForest=p.minForest??(p.minForestDensity==null?null:p.minForestDensity);
 const maxForest=p.maxForest??(p.maxForestDensity==null?null:p.maxForestDensity);
 if(minForest!=null||maxForest!=null){
  if(e.forestType==null)missing.push("forestType");
  else{
   const rank=FOREST_RANK[e.forestType];
   const minRank=typeof minForest==="number"?minForest:FOREST_RANK[minForest];
   const maxRank=typeof maxForest==="number"?maxForest:FOREST_RANK[maxForest];
   if(rank===undefined||minForest!=null&&minRank===undefined||maxForest!=null&&maxRank===undefined)missing.push("forestType");
   else{
    if(minForest!=null&&rank<minRank)failures.push("forest_below_minimum");
    if(maxForest!=null&&rank>maxRank)failures.push("forest_above_maximum");
   }
  }
 }
 if(p.waterType&&p.waterType!==e.waterType)failures.push("waterType");
 if(p.terrain&&!p.terrain.includes(e.terrain))failures.push("terrain");
 return{suitable:failures.length===0&&missing.length===0,failures:[...new Set(failures)],missing:[...new Set(missing)]};
}
/**
 * Evaluates the 1.21.x BuiltinFauna/ClimatePlacement profile schema.
 * Environmental measurements must come from the TFC world sampler; unavailable
 * measurements are returned as missing rather than approximated.
 */
export function evaluateOfficialFaunaHabitat(profile,environment){
 const p=profile??{},e=environment??{},failures=[],missing=[];
 const number=(key)=>{const value=e[key];if(typeof value==="number")return Number.isFinite(value)?value:null;if(typeof value==="string"&&value.trim()!==""){const parsed=Number(value);return Number.isFinite(parsed)?parsed:null;}return null;};
 const checkRange=(valueKey,min,max,lowFail,highFail)=>{
  if(min===undefined&&max===undefined)return;
  const value=number(valueKey);
  if(value===null){missing.push(valueKey);return;}
  if(min!==undefined&&value<min)failures.push(lowFail);
  if(max!==undefined&&value>max)failures.push(highFail);
 };
 checkRange("temperatureC",p.minTemperatureC,p.maxTemperatureC,"temperature_low","temperature_high");
 const waterKey=p.ignoreRivers===true?"averageRainfall":"averageGroundwater";
 checkRange(waterKey,p.minGroundwater,p.maxGroundwater,"groundwater_low","groundwater_high");
 checkRange("forestDensity",p.minForestDensity,p.maxForestDensity,"forest_below_minimum","forest_above_maximum");
 checkRange("y",p.minElevation,p.maxElevation,"elevation_low","elevation_high");
 if(p.distanceBelowSeaLevel!==undefined&&p.distanceBelowSeaLevel!==-1){
  const y=number("y"),sea=number("seaLevel");
  if(y===null)missing.push("y");
  if(sea===null)missing.push("seaLevel");
  else if(y>sea-p.distanceBelowSeaLevel)failures.push("water_too_shallow");
 }
 if(p.maxBrightness!==undefined&&p.maxBrightness!==-1){
  const brightness=number("brightness");
  if(brightness===null)missing.push("brightness");
  else if(brightness>p.maxBrightness)failures.push("brightness_high");
 }
 if(p.solidGround===true){
  if(e.solidGround===undefined||e.solidGround===null)missing.push("solidGround");
  else if(e.solidGround!==true)failures.push("solid_ground_required");
 }
 if(Array.isArray(p.months)&&p.months.length){
  if(e.month===undefined||e.month===null)missing.push("month");
  else if(!p.months.includes(String(e.month).toUpperCase()))failures.push("out_of_season");
 }
 if(p.fuzzy===true&&failures.length===0&&missing.length===0){
  const temperature=number("temperatureC"),water=number(waterKey),rainVariance=number("rainVariance");
  if(temperature===null)missing.push("temperatureC");
  if(water===null)missing.push(waterKey);
  if(rainVariance===null)missing.push("rainVariance");
  const rolls=Array.isArray(e.randomFloats)?e.randomFloats.slice(0,2).map(Number):[];
  if(rolls.length!==2||rolls.some(v=>!Number.isFinite(v)||v<0||v>=1))missing.push("randomFloats");
  if(missing.length===0){
   const minTemp=p.minTemperatureC??Number.NEGATIVE_INFINITY,maxTemp=p.maxTemperatureC??Number.POSITIVE_INFINITY;
   const minWater=p.minGroundwater??Number.NEGATIVE_INFINITY,maxWater=p.maxGroundwater??Number.POSITIVE_INFINITY;
   const norm=(v,min,max)=>Number.isFinite(min)&&Number.isFinite(max)&&max>min?Math.abs(v-(min+max)/2)/(max-min):0;
   const maxDelta=Math.max(norm(temperature,minTemp,maxTemp),norm(water,minWater,maxWater),Math.abs(rainVariance)/2);
   if(!(rolls[0]*rolls[1]>maxDelta))failures.push("fuzzy_climate_roll");
  }
 }
 return{suitable:failures.length===0&&missing.length===0,failures:[...new Set(failures)],missing:[...new Set(missing)],waterMetric:waterKey};
}
export function canFeedAnimal(i,currentTime){const a=createAnimalState(i),time=Number(currentTime),lastFedAt=a.lastFedAt>=0?a.lastFedAt:a.lastFedDay;return Number.isFinite(time)&&(lastFedAt<0||time-lastFedAt>1);}
export function feedAnimal(i,g=6,h=0,{currentDay=null,currentTime=null,adultFamiliarityCap=100}={}){const a=createAnimalState(i);if(!a.isAlive)return a;const cap=a.lifeStage==="juvenile"?100:clamp(finiteOr(adultFamiliarityCap,100),0,100);if(a.lifeStage==="juvenile"||a.familiarity<cap)a.familiarity=clamp(a.familiarity+Math.max(0,finiteOr(g,0)),0,cap);a.health=clamp(a.health+Math.max(0,finiteOr(h,0)),0,100);a.hunger=clamp(a.hunger-35,0,100);a.thirst=clamp(a.thirst-5,0,100);const fedAt=currentTime!==null&&currentTime!==undefined&&Number.isFinite(Number(currentTime))?Number(currentTime):currentDay!==null&&currentDay!==undefined&&Number.isFinite(Number(currentDay))?Number(currentDay):null;if(fedAt!==null){a.lastFedAt=fedAt;a.lastFamiliarityDecay=fedAt;}if(currentDay!==null&&currentDay!==undefined&&Number.isFinite(Number(currentDay)))a.lastFedDay=Math.floor(Number(currentDay));else if(fedAt!==null)a.lastFedDay=Math.floor(fedAt);return a;}
export function waterAnimal(i,n=30){const a=createAnimalState(i);if(!a.isAlive)return a;a.thirst=clamp(a.thirst-Math.max(0,finiteOr(n,0)),0,100);return a;}
export function createAnimalOffspringState(parent,species,sex="unknown",currentDay=null){const p=createAnimalState(parent);const familiarity=p.familiarity<90?p.familiarity/2:p.familiarity*0.9;const lastFamiliarityDecay=currentDay!==null&&currentDay!==undefined&&Number.isFinite(Number(currentDay))?Number(currentDay):-1;return createAnimalState({species,sex,ageDays:0,familiarity,health:100,hunger:0,thirst:0,lastFamiliarityDecay,lifeStage:"juvenile"});}
export function advanceAnimalAge(i,d){const a=createAnimalState(i);a.ageDays+=Math.max(0,finiteOr(d,0));return a;}
export function advanceAnimalNeeds(i,d,{hungerPerDay=8,thirstPerDay=12,healthLossPerDay=2,ageElapsedDays=null}={}){
 const a=createAnimalState(i),days=Math.max(0,finiteOr(d,0)),ageDays=ageElapsedDays===null?days:Math.max(0,finiteOr(ageElapsedDays,0));
 if(!a.isAlive)return a;
 a.ageDays+=ageDays;
 const integrateStress=(start,rate)=>{
  const r=Math.max(0,finiteOr(rate,0)),s=clamp(start,0,100);
  if(days<=0)return 0;
  if(r===0)return Math.max(0,s-75)*days;
  const begin=Math.max(0,(75-s)/r),finish=Math.min(days,Math.max(0,(100-s)/r));
  const atBegin=Math.max(0,s+r*begin-75),atFinish=Math.max(0,s+r*finish-75);
  return Math.max(0,(atFinish*atFinish-atBegin*atBegin)/(2*r))+(finish<days?25*(days-finish):0);
 };
 const stressArea=integrateStress(a.hunger,hungerPerDay)+integrateStress(a.thirst,thirstPerDay);
 a.hunger=clamp(a.hunger+days*finiteOr(hungerPerDay,8),0,100);
 a.thirst=clamp(a.thirst+days*finiteOr(thirstPerDay,12),0,100);
 a.health=clamp(a.health-Math.max(0,finiteOr(healthLossPerDay,2))*stressArea/50,0,100);
 if(a.lifespanDays!==null&&a.ageDays>=a.lifespanDays){a.isAlive=false;a.deathReason="old_age";a.health=0;a.lifeStage="dead";}
 else if(a.health<=0){a.isAlive=false;a.deathReason="needs_depletion";a.lifeStage="dead";}
 return a;
}
export function canBreed(x,y,p={}){const a=createAnimalState(x),b=createAnimalState(y),adult=finiteOr(p.adultAgeDays,0),f=finiteOr(p.requiredFamiliarity,30),cool=finiteOr(p.breedingCooldownDays,1),currentDay=finiteOr(p.currentDay,0),currentTime=finiteOr(p.currentTime,currentDay),lastFedA=a.lastFedAt>=0?a.lastFedAt:a.lastFedDay,lastFedB=b.lastFedAt>=0?b.lastFedAt:b.lastFedDay,notHungry=lastFedA>=0&&lastFedB>=0&&currentTime>=lastFedA&&currentTime>=lastFedB&&currentTime-lastFedA<=1&&currentTime-lastFedB<=1,compatible=a.species===b.species||(Array.isArray(p.compatibleSpeciesPairs)&&p.compatibleSpeciesPairs.some(pair=>Array.isArray(pair)&&pair.length===2&&pair.includes(a.species)&&pair.includes(b.species)));return a.isAlive&&b.isAlive&&compatible&&a.lifeStage==="adult"&&b.lifeStage==="adult"&&((a.sex==="male"&&b.sex==="female")||(a.sex==="female"&&b.sex==="male"))&&a.ageDays>=adult&&b.ageDays>=adult&&a.health>0&&b.health>0&&a.familiarity>=f&&b.familiarity>=f&&notHungry&&!a.fertilized&&!b.fertilized&&a.pregnancyDays<=0&&b.pregnancyDays<=0&&a.lastBreedAt>=0&&b.lastBreedAt>=0&&currentTime-a.lastBreedAt>=cool&&currentTime-b.lastBreedAt>=cool;}
export function beginPregnancy(i,p,profile={}){const currentDay=finiteOr(profile.currentDay,0),currentTime=finiteOr(profile.currentTime,currentDay);if(!canBreed(i,p,{...profile,currentDay,currentTime}))return{started:false,animal:createAnimalState(i),reason:"breeding_requirements_not_met"};const a=createAnimalState(i);a.pregnancyDays=.001;a.fertilized=true;a.pregnancyOffspringSpecies=profile.offspringSpecies??a.species;a.pregnancyOffspringEntityType=profile.offspringEntityType??null;a.lastBreedAt=currentTime;a.lastFedAt=currentTime-1;a.lastFedDay=Math.floor(currentTime-1);return{started:true,animal:a};}
export function getOffspringCount(profile={},random=Math.random){
 const min=Math.max(1,Math.floor(finiteOr(profile.childCountMin,profile.childCount??1)));
 const max=Math.max(min,Math.floor(finiteOr(profile.childCountMax,profile.childCount??min)));
 const roll=Number(random());
 if(!Number.isFinite(roll)||roll<0||roll>=1)throw new RangeError("random must return a number in [0, 1)");
 return min+Math.floor(roll*(max-min+1));
}
export function advancePregnancy(i,d,g){const a=createAnimalState(i);if(a.pregnancyDays<=0)return{animal:a,birthReady:false,progress:0};const duration=finiteOr(g,0);if(duration<=0)throw new RangeError("gestationDays must be positive");a.pregnancyDays+=Math.max(0,finiteOr(d,0));return{animal:a,birthReady:a.pregnancyDays>=duration,progress:clamp(a.pregnancyDays/duration,0,1)};}
export function canLayEgg(i,{currentDay=0,cooldownDays=1,minimumAgeDays=0,minimumFamiliarity=15,minimumHealth=0,maximumHunger=100,maximumThirst=100,maxUses=Infinity}={}){const a=createAnimalState(i),day=Number(currentDay),withinUseWindow=a.uses<=maxUses||(a.oldDay>=0&&day<=a.oldDay);return Number.isFinite(day)&&a.isAlive&&a.lifeStage==="adult"&&a.sex==="female"&&withinUseWindow&&!(a.oldDay>=0&&day>a.oldDay)&&a.ageDays>=minimumAgeDays&&a.familiarity>minimumFamiliarity&&a.health>0&&a.health>=minimumHealth&&a.hunger<=maximumHunger&&a.thirst<=maximumThirst&&(a.lastEggAt<0||day-a.lastEggAt>=cooldownDays);}
export function recordEggLaid(i,currentDay,{maxUses=Infinity,oldDayDelay=null}={}){const a=createAnimalState(i),day=Number(currentDay);if(!Number.isFinite(day))return a;a.lastEggAt=day;a.uses+=1;if(Number.isFinite(maxUses)&&maxUses>0&&a.uses>maxUses&&a.oldDay<0&&oldDayDelay!==null)a.oldDay=day+Math.max(1,finiteOr(oldDayDelay,1));return a;}
export function canProduce(i,{requiredFamiliarity=0,cooldownDays=0,currentDay=0,minimumAgeDays=0,requiredSex,minimumHealth=0,maximumHunger=100,maximumThirst=100,maxUses=Infinity}={}){const a=createAnimalState(i);const withinUseWindow=a.uses<=maxUses||(a.oldDay>=0&&currentDay<=a.oldDay);return a.isAlive&&a.lifeStage!=="old"&&withinUseWindow&&!(a.oldDay>=0&&currentDay>a.oldDay)&&a.health>0&&a.health>=minimumHealth&&a.hunger<=maximumHunger&&a.thirst<=maximumThirst&&a.ageDays>=minimumAgeDays&&a.familiarity>requiredFamiliarity&&(requiredSex===undefined||a.sex===requiredSex)&&(!a.hasProduced||(currentDay>=a.lastProductAt&&currentDay-a.lastProductAt>=cooldownDays));}
export function recordBreedingUse(input,currentDay,{maxUses=Infinity,useCost=5,oldDayDelay=1}={}){const a=createAnimalState(input),day=Number(currentDay),cost=Math.max(0,Math.floor(finiteOr(useCost,5)));if(!Number.isFinite(day))return a;a.uses+=cost;a.lastFedAt=day-1;a.lastFedDay=Math.floor(day-1);if(Number.isFinite(maxUses)&&maxUses>0&&a.uses>maxUses&&a.oldDay<0)a.oldDay=day+Math.max(1,finiteOr(oldDayDelay,1));return a;}
export function recordProduct(i,d,{maxUses=Infinity,oldDayDelay=null}={}){const a=createAnimalState(i);a.lastProductAt=Math.max(a.lastProductAt,finiteOr(d,a.lastProductAt));a.hasProduced=true;a.uses+=1;if(Number.isFinite(maxUses)&&maxUses>0&&a.uses>maxUses&&a.oldDay<0&&oldDayDelay!==null)a.oldDay=finiteOr(d,0)+Math.max(1,finiteOr(oldDayDelay,1));return a;}

export function grazeAnimal(input,{hungerReduction=2,thirstReduction=0,currentDay=null,currentTime=null}={}){const a=createAnimalState(input);if(!a.isAlive)return a;a.hunger=clamp(a.hunger-Math.max(0,finiteOr(hungerReduction,0)),0,100);a.thirst=clamp(a.thirst-Math.max(0,finiteOr(thirstReduction,0)),0,100);const fedAt=currentTime!==null&&currentTime!==undefined&&Number.isFinite(Number(currentTime))?Number(currentTime):currentDay!==null&&currentDay!==undefined&&Number.isFinite(Number(currentDay))?Number(currentDay):null;if(fedAt!==null){a.lastFedAt=fedAt;a.lastFedDay=Math.floor(fedAt);a.lastFamiliarityDecay=fedAt;}return a;}

export function syncAnimalHealth(input,currentHealth,effectiveMax){
  const animal=createAnimalState(input);
  if(!animal.isAlive)return animal;
  const current=Number(currentHealth),maximum=Number(effectiveMax);
  if(!Number.isFinite(current)||!Number.isFinite(maximum)||maximum<=0)return animal;
  animal.health=clamp((current/maximum)*100,0,100);
  return animal;
}

/**
 * Mirrors the official TFC 1.21.1-4.2.16 fauna spawn-condition order.
 * The caller must supply sampled environment values; unavailable measurements
 * are reported as missing and never silently treated as suitable.
 */
export function evaluateFaunaSpawn(profile, environment, random = Math.random) {
  if (!profile || !environment) throw new TypeError("profile and environment are required");
  if (typeof random !== "function") throw new TypeError("random must be a function");
  const failures = [];
  const missing = [];
  const chance = profile.chance ?? 1;
  if (!Number.isInteger(chance) || chance < 1) throw new RangeError("profile.chance must be a positive integer");
  const roll = Number(random());
  if (!Number.isFinite(roll) || roll < 0 || roll >= 1) throw new RangeError("random must return a number in [0, 1)");
  if (roll >= 1 / chance) failures.push("chance");

  const placement = profile.placement ?? "on_ground";
  if (placement === "in_water" && environment.inWater !== true) failures.push("not_in_water");
  if (placement === "on_ground" && environment.onGround !== true) failures.push("not_on_ground");
  if (!["in_water", "on_ground", "no_restrictions"].includes(placement)) {
    throw new RangeError("unsupported fauna spawn placement: " + placement);
  }

  const minimumDepth = profile.belowSeaLevel ?? profile.distanceBelowSeaLevel;
  if (minimumDepth != null && minimumDepth >= 0) {
    if (environment.belowSeaLevel != null) {
      if (environment.belowSeaLevel < minimumDepth) failures.push(profile.belowSeaLevel != null ? "too_shallow_below_sea_level" : "too_high_above_depth_limit");
    } else if (environment.y != null && environment.seaLevel != null) {
      const sampledDepth = Math.max(0, environment.seaLevel - environment.y);
      if (sampledDepth < minimumDepth) failures.push(profile.belowSeaLevel != null ? "too_shallow_below_sea_level" : "too_high_above_depth_limit");
    } else {
      missing.push("belowSeaLevel");
    }
  }

  if (profile.months != null) {
    if (!Array.isArray(profile.months) || profile.months.some(month => typeof month !== "string" || !TFC_MONTHS.includes(month.toLowerCase()))) throw new RangeError("profile.months must contain valid TFC month names");
    if (profile.months.length > 0) {
      if (environment.month == null) missing.push("month");
      else if (!profile.months.includes(String(environment.month).toLowerCase())) failures.push("wrong_month");
    }
  }

  const climate = evaluateHabitat(profile, environment);
  failures.push(...climate.failures);
  missing.push(...climate.missing);

  // Match TFC ClimatePlacement's fuzzy probability roll after hard climate bounds pass.
  if (profile.fuzzy === true && failures.length === 0 && missing.length === 0) {
    const minTemp = profile.minTemperatureC ?? -Infinity;
    const maxTemp = profile.maxTemperatureC ?? Infinity;
    const minRainfall = profile.minRainfall ?? -Infinity;
    const maxRainfall = profile.maxRainfall ?? Infinity;
    const targetTemp = (minTemp + maxTemp) / 2;
    const targetRainfall = (minRainfall + maxRainfall) / 2;
    const normTempDelta = Math.abs(environment.temperatureC - targetTemp) / (maxTemp - minTemp);
    const normRainfallDelta = Math.abs(environment.rainfall - targetRainfall) / (maxRainfall - minRainfall);
    const fuzzyRoll = Number(random()) * Number(random());
    if (!(fuzzyRoll > Math.max(normTempDelta, normRainfallDelta))) failures.push("fuzzy_climate");
  }

  if (profile.solidGround === true) {
    if (environment.validSpawnGround == null) missing.push("validSpawnGround");
    else if (environment.validSpawnGround !== true) failures.push("invalid_spawn_ground");
  }

  if (profile.maxBrightness != null && profile.maxBrightness >= 0) {
    if (environment.brightness == null) missing.push("brightness");
    else if (environment.brightness > profile.maxBrightness) failures.push("brightness_high");
  }

  return {
    suitable: failures.length === 0 && missing.length === 0,
    failures: [...new Set(failures)],
    missing: [...new Set(missing)],
    chance,
    roll
  };
}

/** TFC default familiarity decay: 0.02 per day below the 0.30 threshold, after a one-day grace period. */
export function advanceAnimalFamiliarityDecay(input,currentDay,{decayLimit=30,decayPerDay=2}={}){
 const a=createAnimalState(input),day=Number(currentDay);
 if(!Number.isFinite(day))throw new TypeError("currentDay must be finite");
 if(a.lastFamiliarityDecay<0){a.lastFamiliarityDecay=day;return a;}
 const elapsedSinceFed=day-a.lastFamiliarityDecay;
 if(a.familiarity>0&&a.familiarity<decayLimit&&elapsedSinceFed>2){
  const decayDays=Math.floor(elapsedSinceFed-1);
  a.familiarity=clamp(a.familiarity-Math.max(0,decayPerDay)*decayDays,0,100);
  a.lastFamiliarityDecay+=decayDays;
 }
 return a;
}
