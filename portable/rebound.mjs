export const reboundFields={rbSuspended:'停牌 (1=是；缺状态待确认)',rbListedDays:'上市自然日数',rbAmount20:'近20完整交易日平均成交额 (元)',rbDecline3:'近3完整交易日累计跌幅 (%)',rbAboveMa60:'最新价 > 60日均线 (1=是)',rbMa20Above60:'20日均线 > 60日均线 (1=是)',rbMorning:'早盘9:45–10:00且报价有效 (1=是)',rbRising:'早盘股价较昨收上涨 (1=是)',rbAboveVwap:'早盘价格 > 当日成交均价 (1=是)',rbSectorStrong:'所属行业上涨且个股强于行业 (1=是)'};
export function reboundRules(stage='daily'){
 const r=[{field:'st',op:'eq',value:0},{field:'rbSuspended',op:'eq',value:0},{field:'rbListedDays',op:'gte',value:60},{field:'rbAmount20',op:'gt',value:300000000},{field:'rbDecline3',op:'between',value:3,max:10},{field:'rbAboveMa60',op:'eq',value:1},{field:'rbMa20Above60',op:'eq',value:1}];
 return stage==='morning'?[...r,{field:'rbMorning',op:'eq',value:1},{field:'ratio',op:'gt',value:1.5},{field:'rbRising',op:'eq',value:1},{field:'rbAboveVwap',op:'eq',value:1},{field:'rbSectorStrong',op:'eq',value:1}]:r;
}
const finite=v=>typeof v==='number'&&Number.isFinite(v);
export function reboundDaily(row,bars,listed,evaluationDay){
 const mean=(n,key)=>{const b=bars.slice(-n);return b.length===n&&b.every(x=>finite(x[key])&&(key==='close'?x[key]>0:x[key]>=0))?b.reduce((a,x)=>a+x[key],0)/n:null};
 const m20=mean(20,'close'),m60=mean(60,'close');let days=null;
 if(/^\d{8}$/.test(String(listed))){const s=String(listed),iso=`${s.slice(0,4)}-${s.slice(4,6)}-${s.slice(6,8)}`;const n=(Date.parse(evaluationDay+'T00:00:00Z')-Date.parse(iso+'T00:00:00Z'))/86400000;if(Number.isFinite(n)&&n>=0&&new Date(Date.parse(iso+'T00:00:00Z')).toISOString().slice(0,10)===iso)days=n;}
 const a=bars.at(-4)?.close,z=bars.at(-1)?.close;
 return {rbListedDays:days,rbAmount20:mean(20,'amount'),rbDecline3:finite(a)&&a>0&&finite(z)&&z>0?(1-z/a)*100:null,rbAboveMa60:m60!==null&&finite(row.price)?Number(row.price>m60):null,rbMa20Above60:m20!==null&&m60!==null?Number(m20>m60):null};
}
export function reboundMorning(q,sector,at){
 const t=Date.parse(at),local=new Date(t+8*3600000),minute=local.getUTCHours()*60+local.getUTCMinutes(),weekday=local.getUTCDay();
 const fresh=x=>Number.isFinite(Date.parse(x))&&t-Date.parse(x)>=0&&t-Date.parse(x)<=120000;
 const valid=weekday>=1&&weekday<=5&&minute>=585&&minute<=600&&fresh(q?.quoteAt);
 const vwap=finite(q?.volume)&&q.volume>0&&finite(q.amount)&&q.amount>0?q.amount/q.volume:null;
 return {rbMorning:valid?1:null,rbRising:valid&&finite(q.gain)?Number(q.gain>0):null,rbAboveVwap:valid&&finite(q.price)&&vwap!==null?Number(q.price>vwap):null,rbSectorStrong:valid&&sector&&fresh(sector.quoteAt)&&finite(sector.gain)&&finite(q.gain)?Number(sector.gain>0&&q.gain>sector.gain):null};
}
