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
 return rows.map(x=>x.name+": runs="+x.runs+", failures="+x.failures+", last="+x.lastMs+"ms, avg="+x.averageMs+"ms, max="+x.maxMs+"ms").join("\\n");
}
