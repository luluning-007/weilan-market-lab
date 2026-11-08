import test from 'node:test';import assert from 'node:assert/strict';
import{mergeBars,barStats,shiftRange}from'../portable/chart-data.mjs';
const b=(time,close)=>({time,open:10,high:15,low:8,close,volume:100});
test('history merges chronologically, replaces duplicate timestamps and rejects malformed bars',()=>{const a=b('2026-01-02T15:00:00+08:00',12),old=b('2026-01-01T15:00:00+08:00',10);const rows=mergeBars([a],[old,{...a,close:13},{...old,time:'bad'}]);assert.equal(rows.length,2);assert.equal(rows[1].close,13);assert.equal(rows[0].time,old.time);});
test('change uses preceding close, not current open; missing predecessor stays unknown',()=>{const rows=[b('2026-01-01',10),b('2026-01-02',12)];assert.equal(barStats(rows,1).changePct,20);assert.equal(barStats(rows,0).changePct,null);});
test('prepending history preserves visual position by shifting logical indexes',()=>assert.deepEqual(shiftRange({from:3,to:83},200),{from:203,to:283}));
