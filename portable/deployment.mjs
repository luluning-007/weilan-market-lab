export function deploymentConfig(env=process.env){
 const publicHost=env.PUBLIC_HOST||env.RENDER_EXTERNAL_HOSTNAME||'';
 return {publicHost,publicOrigin:env.PUBLIC_ORIGIN||(env.RENDER_EXTERNAL_HOSTNAME?'https://'+env.RENDER_EXTERNAL_HOSTNAME:''),ephemeral:env.CLOUD_TRIAL==='1'};
}
// Backups are trusted local exports, not executable instructions. Preserve new KV namespaces.
export function validateBackup(backup){
 if(backup?.format!=='weilan-portable-v1'||!Array.isArray(backup.records))throw Error('不是完整尾澜备份');
 const keys=new Set();
 for(const r of backup.records){
  if(!r||typeof r.key!=='string'||!r.key.length||r.key.length>256||/[\x00-\x1f\x7f]/.test(r.key)||r.value===undefined||keys.has(r.key))throw Error('备份记录无效或键重复');
  keys.add(r.key);
 }
 return backup.records;
}
