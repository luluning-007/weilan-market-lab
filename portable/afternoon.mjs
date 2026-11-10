import {indicators} from './ta.mjs';
export const afternoonFields={pmOfficialStatus:'官方停牌与退市整理状态已核验',pmBoard:'股票范围 (1主板/2创业板/3科创板/4北交所)',pmTrend:'昨日MA5>MA10>MA20且MA20较5日前上升',pmMa20Up:'昨日MA20不下降',pmAbove20:'现价高于昨日MA20',pmAbove60:'昨日收盘高于MA60',pmMa20Above60:'昨日MA20高于MA60',pmDecline3:'截至昨日3日跌幅 (%)',pmChange10:'截至昨日10日涨跌幅 (%)',pmRsi:'昨日RSI14',pmShrink:'回调3日均量低于此前5日',pmBand10:'前10日高低价区间幅度 (%)',pmBreak10:'现价突破前10日最高价',pmAmount20:'前20完整交易日平均成交额 (元)',pmListed:'至少61根历史日线（上市超过60交易日的保守证据）',pmStatus:'名称无ST/退且当日有成交（非官方状态核验）',pmAdjusted:'复权与除权口径已核验',pmFresh:'当前报价两分钟内且交易时段',pmWindow:'14:30–14:50确认窗口',pmVwap:'现价高于当日成交均价',pmHoldVwap:'连续3根5分钟线高于各自时点VWAP',pmUpper:'现价位于当日振幅上部30%',pmHigherLows:'午后最近3根完整5分钟线低点抬高',pmHoldBreak:'最近2根5分钟收盘高于10日突破位',pmMorningBreak:'最近2根5分钟收盘高于上午高点',pmVolume30:'最近30分钟成交额/前5日同段均额',pmSectorStrong:'行业上涨且个股强于行业（带时标）',pmSectorImproving:'行业午后改善（需同期快照）',pmSectorLeader:'行业前20%且上涨家数≥60%',pmLag5:'个股前5日落后行业（同口径）',pmAfternoonRelative:'13点以来强于行业',pmOpeningGain:'午后开盘前11:30收盘涨幅 (%)',pmBenchmarkRelative:'13点以来强于市场基准',pmNoDump:'最近3根5分钟无放量下跌'};
const eq=field=>({field,op:'eq',value:1}),between=(field,value,max)=>({field,op:'between',value,max}),gte=(field,value)=>({field,op:'gte',value}),lte=(field,value)=>({field,op:'lte',value});
export const afternoonPresets=[
 {id:'trend',name:'强势延续',tag:'趋势',description:'均线向上、行业支持，尾盘仍有承接。',pool:[eq('pmTrend'),between('gain',2,6),eq('pmSectorStrong')],confirm:[eq('pmHoldVwap'),eq('pmUpper'),eq('pmNoDump')]},
 {id:'pullback',name:'趋势回调企稳',tag:'回调',description:'中期趋势保持，回调缩量后重新站稳。',pool:[eq('pmMa20Above60'),between('pmDecline3',3,8),eq('pmAbove60'),eq('pmShrink'),between('gain',0,4)],confirm:[eq('pmVwap'),eq('pmHigherLows')]},
 {id:'breakout',name:'平台突破',tag:'突破',description:'十日窄幅平台向上突破，确认没有跌回。',pool:[lte('pmBand10',8),eq('pmMa20Up'),eq('pmBreak10'),between('gain',1,6)],confirm:[eq('pmHoldBreak'),gte('pmVolume30',1.2)]},
 {id:'oversold',name:'超跌修复',tag:'实验',description:'跌幅大只是前提，必须看到企稳及行业改善。',pool:[lte('pmChange10',-10),{field:'pmRsi',op:'lt',value:35},between('gain',1,5)],confirm:[eq('pmVwap'),eq('pmHigherLows'),eq('pmSectorImproving')]},
 {id:'laggard',name:'强行业内补涨',tag:'实验',description:'强行业里此前落后、午后开始跟随的股票。',pool:[eq('pmSectorLeader'),eq('pmLag5'),eq('pmAbove20'),{field:'gain',op:'gt',value:0}],confirm:[eq('pmVwap'),eq('pmAfternoonRelative')]},
 {id:'afternoon',name:'午后转强',tag:'盘中观察',description:'13点表现普通，午后突破上午高点并持续增强。',pool:[between('pmOpeningGain',-1,2),between('gain',1,5),eq('pmBenchmarkRelative')],confirm:[eq('pmMorningBreak'),gte('pmVolume30',1.2),eq('pmSectorImproving')]}
];
export function afternoonRules(id,scope=1,stage='pool'){
 const p=afternoonPresets.find(p=>p.id===id);if(!p||![0,1,2,3,4].includes(scope)||!['pool','confirm'].includes(stage))throw Error('组合参数无效');
 return structuredClone([...(scope?[{field:'pmBoard',op:'eq',value:scope}]:[{field:'pmBoard',op:'gte',value:1}]),{field:'st',op:'eq',value:0},eq('pmStatus'),eq('pmListed'),eq('pmAdjusted'),gte('pmAmount20',1e8),gte('amount',5e7),...p.pool,...(stage==='confirm'?[eq('pmOfficialStatus'),eq('pmFresh'),eq('pmWindow'),...p.confirm]:[])]);
}
export function boardId(code=''){return /^\d{6}\.BJ$/.test(code)?4:/^688\d{3}\.SH$/.test(code)?3:/^30\d{4}\.SZ$/.test(code)?2:/^(60\d{4}\.SH|00\d{4}\.SZ)$/.test(code)?1:null;}
const finite=n=>typeof n==='number'&&Number.isFinite(n),mean=a=>a.reduce((s,n)=>s+n,0)/a.length;
export function afternoonMetrics({row={},daily=[],quote=null,minutes=[],at=new Date().toISOString(),evidence={}}={}){
 const out=Object.fromEntries(Object.keys(afternoonFields).map(k=>[k,null]));out.pmBoard=boardId(row.code);
 const stamp=Date.parse(at),local=new Date(stamp+8*3600000),day=local.toISOString().slice(0,10),clock=local.getUTCHours()*60+local.getUTCMinutes(),weekday=local.getUTCDay();
 out.pmWindow=Number(weekday>0&&weekday<6&&clock>=870&&clock<=890);
 const isSession=weekday>0&&weekday<6&&((clock>=570&&clock<=690)||(clock>=780&&clock<897));
 if(quote?.quoteAt)out.pmFresh=Number(isSession&&stamp-Date.parse(quote.quoteAt)>=0&&stamp-Date.parse(quote.quoteAt)<=120000&&quote.quoteAt.slice(0,10)===day);
 const bars=[...new Map(daily.filter(b=>Date.parse(b.time)<stamp&&b.time.slice(0,10)<day).map(b=>[b.time.slice(0,10),b])).values()].sort((a,b)=>Date.parse(a.time)-Date.parse(b.time));
 const valid=bars.every(b=>['close','high','low','volume'].every(k=>finite(b[k]))&&b.close>0&&b.low>0&&b.high>=b.low&&b.volume>=0),n=bars.length;
 // Missing source metadata stays unknown; raw daily bars are never certified as adjusted.
 if(evidence.adjusted===true)out.pmAdjusted=1;
 if(typeof evidence.statusVerified==='boolean'){out.pmStatus=Number(evidence.statusVerified);out.pmOfficialStatus=Number(evidence.statusVerified);}
 else if(quote?.quoteAt?.slice(0,10)===day&&typeof quote.name==='string'&&finite(quote.volume)&&quote.volume>0)out.pmStatus=Number(!/ST|退/i.test(quote.name));
 if(n>60)out.pmListed=1;
 if(n>=20&&bars.slice(-20).every(b=>finite(b.amount)&&b.amount>=0))out.pmAmount20=mean(bars.slice(-20).map(b=>b.amount));
 if(valid&&n){const i=indicators(bars),m=k=>i[k].at(-1),last=bars.at(-1).close;
  if(n>=25)out.pmTrend=Number(m('ma5')>m('ma10')&&m('ma10')>m('ma20')&&m('ma20')>i.ma20.at(-6));
  if(n>=21)out.pmMa20Up=Number(m('ma20')>=i.ma20.at(-2));
  if(n>=20&&finite(row.price))out.pmAbove20=Number(row.price>m('ma20'));
  if(n>=60){out.pmAbove60=Number(last>m('ma60'));out.pmMa20Above60=Number(m('ma20')>m('ma60'));}
  if(n>=4)out.pmDecline3=(1-last/bars.at(-4).close)*100;
  if(n>=11)out.pmChange10=(last/bars.at(-11).close-1)*100;
  out.pmRsi=m('rsi');if(n>=8)out.pmShrink=Number(mean(bars.slice(-3).map(b=>b.volume))<mean(bars.slice(-8,-3).map(b=>b.volume)));
  if(n>=10){const hi=Math.max(...bars.slice(-10).map(b=>b.high)),lo=Math.min(...bars.slice(-10).map(b=>b.low));out.pmBand10=(hi/lo-1)*100;if(finite(row.price))out.pmBreak10=Number(row.price>hi);}
 }
 const today=[...new Map(minutes.filter(b=>b.time.slice(0,10)===day&&Date.parse(b.time)<=stamp).map(b=>[b.time,b])).values()].sort((a,b)=>Date.parse(a.time)-Date.parse(b.time));
 const morningClose=today.find(b=>b.time.slice(11,16)==='11:30');
 if(morningClose&&finite(morningClose.close)&&finite(quote?.previous)&&quote.previous>0)out.pmOpeningGain=(morningClose.close/quote.previous-1)*100;
 const tail=today.slice(-3),freshBars=tail.length===3&&stamp-Date.parse(tail.at(-1).time)<=360000&&tail.slice(1).every((b,j)=>Date.parse(b.time)-Date.parse(tail[j].time)===300000);
 if(out.pmFresh===1){
  const recent=today.slice(-6),slots=recent.map(b=>b.time.slice(11,16));
  const complete=recent.length===6&&recent.every(b=>finite(b.amount)&&b.amount>=0)&&recent.slice(1).every((b,j)=>Date.parse(b.time)-Date.parse(recent[j].time)===300000)&&stamp-Date.parse(recent.at(-1).time)<=360000;
  const priorDays=[...new Set(minutes.filter(b=>b.time.slice(0,10)<day).map(b=>b.time.slice(0,10)))].sort().slice(-5);
  if(complete&&priorDays.length===5){const totals=priorDays.map(d=>{const group=minutes.filter(b=>b.time.slice(0,10)===d&&slots.includes(b.time.slice(11,16)));return group.length===6&&new Set(group.map(b=>b.time)).size===6&&group.every(b=>finite(b.amount)&&b.amount>=0)?group.reduce((s,b)=>s+b.amount,0):null});if(totals.every(finite)&&mean(totals)>0)out.pmVolume30=recent.reduce((s,b)=>s+b.amount,0)/mean(totals);}

  if(finite(quote.amount)&&finite(quote.volume)&&quote.amount>0&&quote.volume>0&&finite(quote.price))out.pmVwap=Number(quote.price>quote.amount/quote.volume);
  if([quote.price,quote.high,quote.low].every(finite)&&quote.high>quote.low)out.pmUpper=Number((quote.price-quote.low)/(quote.high-quote.low)>=.7);
  if(freshBars){
   if(tail.every(b=>b.time.slice(11,16)>='13:05'&&finite(b.low)))out.pmHigherLows=Number(tail[0].low<tail[1].low&&tail[1].low<tail[2].low);
   if(tail.every(b=>['volume','close','open'].every(k=>finite(b[k]))))out.pmNoDump=Number(tail.slice(1).every((b,j)=>!(b.close<b.open&&b.volume>tail[j].volume*1.5)));
   if(valid&&n>=10)out.pmHoldBreak=Number(tail.slice(-2).every(b=>finite(b.close)&&b.close>Math.max(...bars.slice(-10).map(x=>x.high))));
   const morning=today.filter(b=>b.time.slice(11,16)>='09:35'&&b.time.slice(11,16)<='11:30');
   if(morning.length===24&&morning.every(b=>finite(b.high)))out.pmMorningBreak=Number(tail.slice(-2).every(b=>finite(b.close)&&b.close>Math.max(...morning.map(b=>b.high))));
   // Historical VWAP requires true amounts for every preceding bar, never close*volume.
   const expected=24+Math.floor((Date.parse(tail.at(-1).time)-Date.parse(day+'T13:00:00+08:00'))/300000);
   if(today.length===expected&&today[0]?.time.slice(11,16)==='09:35'&&today.every(b=>finite(b.amount)&&b.amount>=0&&finite(b.volume)&&b.volume>=0)){
    let amount=0,volume=0;const points=today.map(b=>{amount+=b.amount;volume+=b.volume;return volume?b.close>amount/volume:null});if(points.slice(-3).every(x=>x!==null))out.pmHoldVwap=Number(points.slice(-3).every(Boolean));
   }
  }
 }
 return out;
}

export function identifyAfternoon(rules){for(const p of afternoonPresets)for(const scope of [0,1,2,3,4])for(const stage of ['pool','confirm'])if(JSON.stringify(rules)===JSON.stringify(afternoonRules(p.id,scope,stage)))return {id:p.id,name:p.name,scope,stage,label:p.name+' · '+(stage==='pool'?'初筛':'尾盘确认')};return null;}
