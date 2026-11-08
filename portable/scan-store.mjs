// Durable result snapshots. Running tasks remain in memory; a saved unfinished task
// is explicitly interrupted after a server restart, never claimed to keep running.
export function scanStore(get,put){
 function save(job){put('custom-scan:'+job.id,job);const ids=[job.id,...(get('scan-index:'+job.market)||[]).filter(id=>id!==job.id)].slice(0,30);put('scan-index:'+job.market,ids);}
 function read(id){const j=get('custom-scan:'+id);return j?.status==='running'?{...j,status:'interrupted',recoveryNote:'服务曾停止，任务已中断；已完成部分保留，可重新运行。'}:j;}
 const list=m=>(get('scan-index:'+m)||[]).map(read).filter(Boolean);
 return {save,read,list,latest:m=>list(m)[0]||null};
}
