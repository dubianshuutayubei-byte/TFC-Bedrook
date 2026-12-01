const metrics=new Map();
export function recordRuntimeTask(name,startedAt,failed=false){
 const elapsed=Math.max(0,Date.now()-startedAt);
 const current=metrics.get(name)??{runs:0,failures:0,lastMs:0,maxMs:0,totalMs:0};
 current.runs++;if(failed)current.failures++;current.lastMs=elapsed;current.maxMs=Math.max(current.maxMs,elapsed);current.totalMs+=elapsed;metrics.set(name,current);
}
export function getRuntimeDiagnostics(){
 return [...metrics.entries()].map(([name,m])=>({name,...m,averageMs:m.runs?Number((m.totalMs/m.runs).toFixed(2)):0}));
}
export function formatRuntimeDiagnostics(){
 const rows=getRuntimeDiagnostics();
 if(!rows.length)return "まだ計測データがありません。";
 return rows.map(x=>x.name+": runs="+x.runs+", failures="+x.failures+", last="+x.lastMs+"ms, avg="+x.averageMs+"ms, max="+x.maxMs+"ms").join("\n");
}

const CROP_STORAGE_KINDS=Object.freeze(["crop_progress","crop_quality","crop_yield_weight","crop_absorbed_nutrients","crop_expiry","crop_expired","crop_last_update","crop_update_journal","crop_spread_parent","crop_spread_used"]);
const CROP_STORAGE_PREFIXES=Object.freeze(CROP_STORAGE_KINDS.map(kind=>"tfc:"+kind+":"));
export function getAgricultureStorageDiagnostics(worldLike){
 if(!worldLike||typeof worldLike.getDynamicPropertyIds!=="function"||typeof worldLike.getDynamicPropertyTotalByteCount!=="function")throw new TypeError("world dynamic-property diagnostics are required");
 const ids=worldLike.getDynamicPropertyIds();
 if(!Array.isArray(ids)||!ids.every(id=>typeof id==="string"))throw new TypeError("dynamic-property identifiers must be an array of strings");
 const soil=ids.filter(id=>id.startsWith("tfc:soil:"));
 const crop=ids.filter(id=>CROP_STORAGE_PREFIXES.some(prefix=>id.startsWith(prefix)));
 const journals=ids.filter(id=>id.startsWith("tfc:crop_update_journal:"));
 const bytes=worldLike.getDynamicPropertyTotalByteCount();
 if(!Number.isFinite(bytes)||bytes<0)throw new TypeError("dynamic-property byte count must be non-negative");
 const cropBreakdown=Object.fromEntries(CROP_STORAGE_KINDS.map((kind,index)=>[kind,ids.filter(id=>id.startsWith(CROP_STORAGE_PREFIXES[index])).length]));
 let journalStats=null;
 if(typeof worldLike.getDynamicProperty==="function"){
  let valid=0,invalid=0,totalChars=0,maxChars=0;
  for(const key of journals){
   let raw;try{raw=worldLike.getDynamicProperty(key);}catch{invalid++;continue;}
   if(typeof raw!=="string"){invalid++;continue;}
   totalChars+=raw.length;maxChars=Math.max(maxChars,raw.length);
   try{const parsed=JSON.parse(raw);if(parsed&&typeof parsed==="object"&&!Array.isArray(parsed))valid++;else invalid++;}catch{invalid++;}
  }
  journalStats={valid,invalid,totalChars,maxChars};
 }
 return {totalProperties:ids.length,totalBytes:bytes,soilProperties:soil.length,cropProperties:crop.length,cropJournals:journals.length,cropBreakdown,journalStats};
}
export function formatAgricultureStorageDiagnostics(worldLike){
 const s=getAgricultureStorageDiagnostics(worldLike);
 const details=Object.entries(s.cropBreakdown).filter(([,count])=>count>0).map(([kind,count])=>kind+"="+count).join(", ")||"作物データなし";
 const journal=s.journalStats? "ジャーナル有効="+s.journalStats.valid+"件 / 不正="+s.journalStats.invalid+"件 / 合計="+s.journalStats.totalChars+"文字 / 最大="+s.journalStats.maxChars+"文字":"ジャーナル内容の取得APIなし";
 return "農業Dynamic Property: 土壌="+s.soilProperties+"件 / 作物="+s.cropProperties+"件 / 保留ジャーナル="+s.cropJournals+"件\n作物内訳: "+details+"\n"+journal+"\nワールド全体: "+s.totalProperties+"件 / "+s.totalBytes+" bytes";
}
