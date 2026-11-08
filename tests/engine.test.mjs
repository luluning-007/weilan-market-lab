import test from 'node:test';
import assert from 'node:assert/strict';
import {evaluate, defaults} from '../lib/engine.ts';
const asOf='2026-11-06T14:40:00+08:00';
function fixture(){return {code:'600001.SH',name:'测试公司',sector:'测试',mainboard:true,st:false,suspended:false,price:10.4,gain:4,ratio:1.5,turnover:6,cap:100,quoteAt:asOf,benchmarkGain:1,daily:Array.from({length:65},(_,i)=>({time:new Date(Date.UTC(2026,7,1+i)).toISOString(),open:8+i*.03,close:8+i*.03,high:8.05+i*.03,low:7.95+i*.03,volume:1000+i*20,amount:10000})),minutes:[...Array.from({length:10},(_,i)=>({time:`2026-11-06T14:${10+i}:00+08:00`,open:10.4,high:10.41,low:10.3,close:10.4,volume:100,amount:1040})),{time:'2026-11-06T14:20:00+08:00',open:10.4,high:10.5,low:10.4,close:10.48,volume:100,amount:1040},...Array.from({length:20},(_,i)=>({time:`2026-11-06T14:${21+i}:00+08:00`,open:10.41,high:10.43,low:10.4,close:10.42,volume:100,amount:1040}))]};}
test('each of the eight rules produces an explanation',()=>assert.equal(evaluate(fixture(),defaults,asOf).checks.length,8));
test('inclusive range boundaries survive hard screening',()=>{for(const gain of [3,5]){const r=evaluate({...fixture(),gain},defaults,asOf);assert.equal(r.checks.find(c=>c.id===1)?.state,'pass');}});
test('out-of-range gain excludes the stock',()=>assert.equal(evaluate({...fixture(),gain:5.01},defaults,asOf).status,'excluded'));
test('missing ratio is unknown, never zero or pass',()=>assert.equal(evaluate({...fixture(),ratio:null},defaults,asOf).checks.find(c=>c.id===2)?.state,'unknown'));
test('stale quotes cannot pass',()=>assert.equal(evaluate({...fixture(),quoteAt:'2026-11-06T14:00:00+08:00'},defaults,asOf).status,'pending'));
test('future bars cannot change historical decision',()=>{let s=fixture();const a=evaluate(s,defaults,asOf);s.minutes.push({time:'2026-11-06T14:50:00+08:00',open:20,high:20,low:20,close:20,volume:100000,amount:2000000});assert.deepEqual(evaluate(s,defaults,asOf).checks,a.checks);});
test('zero volume does not produce valid VWAP',()=>{const s=fixture();s.minutes=s.minutes.map(b=>({...b,volume:0,amount:0}));assert.equal(evaluate(s,defaults,asOf).checks.find(c=>c.id===7)?.state,'unknown');});
test('mainboard membership is mandatory',()=>assert.equal(evaluate({...fixture(),mainboard:false},defaults,asOf).status,'excluded'));
test('incomplete minute timeline fails closed',()=>{const r=evaluate(fixture(),defaults,asOf);assert.equal(r.checks.find(c=>c.id===8)?.state,'unknown');});
