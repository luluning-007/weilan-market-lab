import assert from'node:assert/strict';const base='http://127.0.0.1:5173';const cookie=(await fetch(base+'/signin-with-chatgpt?return_to=/',{redirect:'manual'})).headers.get('set-cookie').split(';')[0];
async function call(b,auth=true){const r=await fetch(base+'/api/paper',{method:'POST',headers:{...(auth?{cookie}:{}),'Content-Type':'application/json',Origin:base},body:JSON.stringify({mode:'demo',...b})});return {status:r.status,data:await r.json()};}
assert.equal((await call({action:'create',initial:1000000},false)).status,401);
let r=await call({action:'create',initial:1000000,confirm:true});assert.equal(r.status,200,JSON.stringify(r.data));
const o={action:'trade',id:crypto.randomUUID(),side:'buy',code:'DEMO001',quantity:100};r=await call(o);assert.equal(r.status,200);const cash=r.data.account.cash;assert.equal((await call(o)).data.account.cash,cash);
r=await call({...o,id:crypto.randomUUID(),side:'sell'});assert.equal(r.status,400);
r=await call({action:'advance'});assert.equal(r.status,200);
r=await call({...o,id:crypto.randomUUID(),side:'sell'});assert.equal(r.status,200);assert.equal(r.data.account.lots.length,0);
console.log('PASS: cloud auth, creation, buy, idempotency, T+1, advance, sell');
