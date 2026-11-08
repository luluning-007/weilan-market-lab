import test from 'node:test';import assert from 'node:assert/strict';
import {reboundRules,reboundDaily,reboundMorning} from '../portable/rebound.mjs';
import {match,validateRules} from '../portable/rules.mjs';
test('rebound bundle uses strict boundaries and cumulative three-session decline',()=>{
 validateRules(reboundRules('daily'));validateRules(reboundRules('morning'));
 assert.equal(match({ratio:1.5},{field:'ratio',op:'gt',value:1.5}),false);
 const bars=Array.from({length:60},(_,i)=>({close:i<40?80:100,amount:400000000,time:`2026-10-${String(i%28+1).padStart(2,'0')}`}));bars.at(-1).close=95;
 const d=reboundDaily({price:101},bars,'20260101','2026-11-08');
 assert.ok(Math.abs(d.rbDecline3-5)<1e-8);assert.equal(d.rbAmount20,400000000);assert.equal(d.rbAboveMa60,1);assert.equal(d.rbMa20Above60,1);
 bars.at(-1).amount=null;assert.equal(reboundDaily({},bars,null,'2026-11-08').rbAmount20,null);
});
test('morning rejects stale or out-of-window quotes and unknown sector timestamp',()=>{
 const now='2026-11-09T09:50:00+08:00',q={price:11,volume:100,amount:1000,gain:2,quoteAt:now};
 assert.equal(reboundMorning(q,{gain:1,quoteAt:now},now).rbSectorStrong,1);
 assert.equal(reboundMorning(q,{gain:1},now).rbSectorStrong,null);
 assert.equal(reboundMorning(q,null,'2026-11-09T11:00:00+08:00').rbAboveVwap,null);
 assert.equal(reboundMorning(q,null,now).rbAboveVwap,1);
});
