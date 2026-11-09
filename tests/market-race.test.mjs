import test from 'node:test';import assert from 'node:assert/strict';import{firstAvailable}from'../portable/market-race.mjs';
test('one unavailable and one pending provider do not block the successful source',async()=>{
 const result=await firstAvailable(['broken','slow','working'],name=>name==='broken'?Promise.reject(Error('timeout')):name==='slow'?new Promise(()=>{}):Promise.resolve({rows:[{code:'A'}],source:'working'}));
 assert.equal(result.source,'working');
});
test('empty results and provider failures do not replace last good data',async()=>{
 await assert.rejects(firstAvailable(['empty','bad'],name=>name==='empty'?Promise.resolve({rows:[]}):Promise.reject(Error('timeout'))),AggregateError);
});
