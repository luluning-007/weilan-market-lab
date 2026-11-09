export function firstAvailable(providers,request){
 return Promise.any(providers.map(provider=>request(provider).then(data=>{
  if(!Array.isArray(data?.rows)||!data.rows.length)throw Error('空行情');
  return data;
 }).catch(e=>{throw Error(provider+'：'+e.message)})));
}
