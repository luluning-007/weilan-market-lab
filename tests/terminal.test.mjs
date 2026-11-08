import test from 'node:test';
import assert from 'node:assert/strict';
import {createAccount} from '../lib/paper.ts';
test('custom initial capital supports cents and rejects invalid amounts',()=>{assert.equal(createAccount(123456.78,'demo').cash,123456.78);for(const n of [0,-1,Infinity,NaN,1e12,1.001])assert.throws(()=>createAccount(n,'demo'));});
test('dynamic filters handle missing data and deletions without false matches',async()=>{
 const {filterRows}=await import('../portable/rules.mjs');
 const rows=[{code:'A',gain:4,ratio:2},{code:'B',gain:4,ratio:null},{code:'C',gain:8,ratio:2}];
 const rules=[{field:'gain',op:'between',value:3,max:5},{field:'ratio',op:'gte',value:1}];
 const r=filterRows(rows,rules);assert.equal(r.passed.length,1);assert.equal(r.pending.length,1);assert.equal(r.excluded.length,1);assert.equal(r.steps[0].remaining,2);
 assert.equal(filterRows(rows,[]).passed.length,3);assert.throws(()=>filterRows(rows,[{field:'invented',op:'gte',value:1}]));
});
test('technical indicators calculate known values without padding missing history',async()=>{
 const {indicators}=await import('../portable/rules.mjs');const b=Array.from({length:60},(_,i)=>({close:i+1,high:i+2,low:i,volume:100,amount:100*(i+1)}));
 const a=indicators(b);assert.equal(a.ma5.at(-1),58);assert.equal(a.ma20.at(-1),50.5);assert.equal(a.rsi.at(-1),100);assert.equal(a.ma20[0],null);assert.ok(a.macd.at(-1)>0);
});
test('user formulas permit arithmetic but reject code and preserve missing data',async()=>{const{filterRows}=await import('../portable/rules.mjs');const rule={field:'formula',formula:'(price / ma20 - 1) * 100',op:'gte',value:5};assert.equal(filterRows([{price:110,ma20:100}],[rule]).passed.length,1);assert.equal(filterRows([{price:110,ma20:null}],[rule]).pending.length,1);assert.throws(()=>filterRows([],[{...rule,formula:'process.exit()'}]));assert.throws(()=>filterRows([],[{...rule,formula:'price + unknown'}]));});
