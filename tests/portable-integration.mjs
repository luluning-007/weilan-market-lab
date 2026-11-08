import assert from'node:assert/strict';
const base=process.env.TEST_URL||'http://127.0.0.1:8788';
async function req(path,body,method='POST'){const r=await fetch(base+'/api/'+path,{method:body?method:'GET',headers:body?{'Content-Type':'application/json',Origin:base}:undefined,body:body?JSON.stringify(body):undefined});return {status:r.status,data:await r.json()};}
let x=await req('settings');assert.equal(x.status,200);const config=x.data.config;
x=await req('scans',{mode:'demo',config});assert.equal(x.status,200);assert.equal(x.data.results.length,18);const scan=x.data.id;
x=await req('scans/'+scan);assert.equal(x.data.id,scan);
x=await req('paper',{action:'create',mode:'demo',initial:1000000,confirm:true});assert.equal(x.data.account.cash,1000000);
const order={action:'trade',mode:'demo',id:'test-id',side:'buy',code:'DEMO001',quantity:100,scanId:scan,reason:'integration'};
x=await req('paper',order);assert.equal(x.status,200);const cash=x.data.account.cash;assert.ok(cash<1000000);
x=await req('paper',order);assert.equal(x.data.account.cash,cash);assert.equal(x.data.account.fills.length,1);
x=await req('paper',{...order,id:'sell',side:'sell'});assert.equal(x.status,400);assert.match(x.data.error,/T\+1/);
x=await req('paper?mode=demo');assert.equal(x.data.account.fills.length,1);
x=await req('paper',{...order,id:'tampered',price:0.01});assert.equal(x.status,200);assert.ok(x.data.account.fills.at(-1).price>1);
const r=await fetch(base+'/api/paper',{method:'POST',headers:{'Content-Type':'application/json',Origin:'https://evil.invalid'},body:JSON.stringify(order)});assert.equal(r.status,400);
x=await req('backup');assert.equal(x.data.format,'weilan-portable-v1');assert.ok(x.data.records.some(r=>r.key==='paper:demo'));
console.log('PASS: independent settings, screening, persistence, paper buy, idempotency, T+1, server price, origin protection, backup');
