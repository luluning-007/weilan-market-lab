import{indicators,cross,finite,average}from'./ta.mjs';
export const periods=[{key:'m5',api:'5m',label:'5分钟'},{key:'m15',api:'15m',label:'15分钟'},{key:'m30',api:'30m',label:'30分钟'},{key:'h1',api:'1H',label:'60分钟'},{key:'h4',api:'4H',label:'4小时（加密）',cryptoOnly:true},{key:'d1',api:'1D',label:'日线'}];
// Boolean events use 1=yes, 0=no, null=insufficient data. No profitability claims.
export const metrics={
 emaTrend:{label:'EMA20/50趋势向上',group:'均线',description:'至少150根预热；EMA20>EMA50、EMA20向上且收盘>EMA20。指数均线较重视近期价格。'},
 macdCross:{label:'MACD金叉',group:'MACD',description:'最近两根完整K线：前一根 DIF≤DEA，最新 DIF>DEA。参数12/26/9，至少60根预热。'},
 macdCrossRecent3:{label:'近3根MACD金叉',group:'MACD',description:'最近3根完整K线内出现过一次MACD金叉；不代表当前仍处于多头。'},
 macdBearCross:{label:'MACD死叉',group:'MACD',description:'前一根 DIF≥DEA，最新 DIF<DEA。'},
 macdBull:{label:'MACD多头状态',group:'MACD',description:'最新完整K线 DIF>DEA；与“刚刚金叉”不同。'},
 macdAboveZero:{label:'MACD零轴上方',group:'MACD',description:'最新完整K线 DIF>0 且 DEA>0。'},
 macdHistogram:{label:'MACD柱值',group:'MACD',numeric:true,value:0,description:'2×(DIF−DEA)，参数12/26/9。可自己设置阈值。'},
 kdjCross:{label:'KDJ金叉',group:'KDJ',description:'KDJ(9,3,3)：前一根 K≤D，最新 K>D。初始K、D取50，至少30根预热。'},
 kdjCrossRecent3:{label:'近3根KDJ金叉',group:'KDJ',description:'最近3根完整K线内出现过KDJ金叉。'},
 kdjBearCross:{label:'KDJ死叉',group:'KDJ',description:'前一根 K≥D，最新 K<D。'},
 kdjLowCross:{label:'KDJ低位金叉',group:'KDJ',description:'最新KDJ金叉，且交叉前一根的K和D均低于20。'},
 kdjBull:{label:'KDJ多头状态',group:'KDJ',description:'最新完整K线 K>D。'},
 k:{label:'KDJ K值',group:'KDJ',numeric:true,value:20,description:'KDJ(9,3,3)的K线数值。'},
 d:{label:'KDJ D值',group:'KDJ',numeric:true,value:20,description:'KDJ(9,3,3)的D线数值。'},
 j:{label:'KDJ J值',group:'KDJ',numeric:true,value:20,description:'J=3K−2D，可高于100或低于0。'},
 maRibbonExpand:{label:'六线粘合后向上发散',group:'均线',description:'MA3/5/10/15/30/60：前5根内带宽曾≤2%；最新短到长多头排列且六线均上行；带宽连续两次扩大，收盘在全部均线上。至少65根。'},
 maRibbonBull:{label:'六均线多头向上',group:'均线',description:'MA3>MA5>MA10>MA15>MA30>MA60，且六条线均高于前一根。'},
 maBand:{label:'六均线带宽 (%)',group:'均线',numeric:true,op:'lte',value:2,description:'(六条均线最高值/最低值−1)×100。可自设粘合阈值。'},
 maCross:{label:'MA5上穿MA20',group:'均线',description:'前一根MA5≤MA20，最新MA5>MA20。'},
 aboveMa60:{label:'收盘站上MA60',group:'均线',description:'最新完整K线收盘价>同根MA60。'},
 gentleVolume:{label:'温和放量',group:'量价',description:'最近3根成交量严格递增，每次增幅≤80%；最新成交量为此前5根均量的1.1–2倍。所有量须>0。'},
 volumeMultiple:{label:'成交量 / 前5根均量',group:'量价',numeric:true,value:1.5,description:'最新完整K线成交量÷此前5根的均量，不把当前成交量放进分母。'},
 breakout20:{label:'收盘突破前20根高点',group:'量价',description:'最新完整K线收盘价>此前20根最高价，不含当前K线。'},
 volumeBreakout20:{label:'放量突破前20根高点',group:'量价',description:'收盘突破此前20根最高价，且最新成交量≥此前5根均量的1.5倍。'},
 rsi:{label:'RSI14',group:'RSI / 波动',numeric:true,value:50,description:'14周期Wilder平滑RSI。可设置低于30、超过70等条件。'},
 rsiRebound30:{label:'RSI上穿30',group:'RSI / 波动',description:'前一根RSI14≤30，最新>30。'},
 bollBreakUp:{label:'收盘上穿布林上轨',group:'布林带',description:'BOLL(20,2)：前一根收盘≤对应上轨，最新收盘>对应上轨。'},
 bollReboundLower:{label:'收盘重回布林下轨之上',group:'布林带',description:'前一根收盘≤对应下轨，最新收盘>对应下轨。'},
 bollWidth:{label:'布林带宽 (%)',group:'布林带',numeric:true,op:'lte',value:5,description:'(上轨−下轨)/中轨×100；BOLL(20,2)，总体标准差。'},
 atrPct:{label:'ATR14 / 收盘 (%)',group:'RSI / 波动',numeric:true,op:'lte',value:3,description:'Wilder ATR14÷最新完整K线收盘价×100，用于衡量波动幅度。'},
 obvRising:{label:'OBV量能上行',group:'量价',description:'最新OBV高于5根前，且最新一根OBV继续上升；上涨加量、下跌减量。'},
 cci:{label:'CCI20',group:'RSI / 波动',numeric:true,value:100,description:'典型价=(高+低+收)/3；CCI20，常数0.015。'}
};
/** @type {Record<string, any>} */
export const library={};
for(const p of periods)for(const[key,m]of Object.entries(metrics)){const field=p.key+key[0].toUpperCase()+key.slice(1);library[field]={...m,field,metric:key,period:p.api,periodLabel:p.label,label:p.label+' · '+m.label+(m.numeric?'':' (1=是)')};}
export const libraryFields=Object.fromEntries(Object.entries(library).map(([k,v])=>[k,v.label]));
export function ruleOperands(r){return r.field==='formula'?(r.formula.match(/[A-Za-z][A-Za-z0-9]*/g)||[]):[r.field];}
export function requiredPeriods(rules){return [...new Set(rules.flatMap(ruleOperands).filter(k=>library[k]).map(k=>library[k].period))];}
export function closedBars(input,market,period,asOf=new Date().toISOString()){
 const cutoff=Date.parse(asOf),duration=({'5m':5,'15m':15,'30m':30,'1H':60,'4H':240,'1D':1440}[period]||1)*60000;
 const bars=input.filter(b=>{const t=Date.parse(b.time);if(!Number.isFinite(t)||t>cutoff)return false;return market==='crypto'?b.complete===true&&t+duration<=cutoff:t<=cutoff;}).sort((a,b)=>Date.parse(a.time)-Date.parse(b.time));
 // Duplicate timestamps and explicit intraday gaps are not silently filled.
 for(let i=1;i<bars.length;i++){const prev=Date.parse(bars[i-1].time),next=Date.parse(bars[i].time);if(next<=prev)return [];if(market==='crypto'&&next-prev!==duration)return [];if(market==='a'&&period!=='1D'&&bars[i-1].time.slice(0,10)===bars[i].time.slice(0,10)){
  const pm=bars[i-1].time.slice(11,16),nm=bars[i].time.slice(11,16);if(next-prev!==duration&&!(pm==='11:30'&&nm===({'5m':'13:05','15m':'13:15','30m':'13:30','1H':'14:00'}[period])))return [];
 }else if(market==='a'&&period!=='1D'){
  const pm=bars[i-1].time.slice(11,16),nm=bars[i].time.slice(11,16),first={'5m':'09:35','15m':'09:45','30m':'10:00','1H':'10:30'}[period];if(pm!=='15:00'||nm!==first)return [];
 }}return bars;
}
export function calculateMetrics(bars){
 const out=Object.fromEntries(Object.keys(metrics).map(k=>[k,null]));if(!bars.length||bars.some(b=>!['close','high','low','volume'].every(k=>finite(b[k]))||b.close<=0||b.volume<0||b.high<b.low))return out;
 const n=bars.length,t=indicators(bars),c=bars.map(b=>b.close),last=a=>a.at(-1),prev=a=>a.at(-2),event=(a,b)=>cross(a,b),recent=(a,b)=>Number([0,1,2].some(k=>cross(k?a.slice(0,-k):a,k?b.slice(0,-k):b)===1));
 if(n>=150){const ema=p=>{let v=c[0];return c.map(x=>v+=(x-v)*2/(p+1));};const e20=ema(20),e50=ema(50);out.emaTrend=Number(last(e20)>last(e50)&&last(e20)>prev(e20)&&last(c)>last(e20));}
 if(n>=60)Object.assign(out,{macdCross:event(t.dif,t.dea),macdBearCross:cross(t.dif,t.dea,false),macdBull:Number(last(t.dif)>last(t.dea)),macdAboveZero:Number(last(t.dif)>0&&last(t.dea)>0),macdHistogram:last(t.macd)});
 if(n>=62)out.macdCrossRecent3=recent(t.dif,t.dea);
 if(n>=30)Object.assign(out,{kdjCross:event(t.k,t.d),kdjBearCross:cross(t.k,t.d,false),kdjBull:Number(last(t.k)>last(t.d)),kdjLowCross:Number(event(t.k,t.d)===1&&prev(t.k)<20&&prev(t.d)<20),k:last(t.k),d:last(t.d),j:last(t.j)});
 if(n>=32)out.kdjCrossRecent3=recent(t.k,t.d);
 const mas=[3,5,10,15,30,60].map(k=>t['ma'+k]);const band=i=>{const vals=mas.map(a=>a[i]);return vals.every(finite)?(Math.max(...vals)/Math.min(...vals)-1)*100:null;};
 if(n>=60){out.maBand=band(n-1);out.aboveMa60=Number(last(c)>last(t.ma60));}
 if(n>=61){const ordered=mas.every((a,i)=>!i||last(mas[i-1])>last(a)),rising=mas.every(a=>last(a)>prev(a));out.maRibbonBull=Number(ordered&&rising);}
 if(n>=65)out.maRibbonExpand=Number(out.maRibbonBull===1&&last(c)>Math.max(...mas.map(last))&&[1,2,3,4,5].some(k=>band(n-1-k)<=2)&&band(n-1)>band(n-2)&&band(n-2)>band(n-3));
 if(n>=21){out.maCross=event(t.ma5,t.ma20);out.breakout20=Number(last(c)>Math.max(...bars.slice(-21,-1).map(b=>b.high)));out.bollBreakUp=event(c,t.upper);out.bollReboundLower=event(c,t.lower);}
 if(n>=6){const volumes=bars.slice(-6).map(b=>b.volume),mean=average(volumes.slice(0,5));out.volumeMultiple=mean>0?last(volumes)/mean:null;out.gentleVolume=volumes.some(x=>x<=0)?0:Number(volumes[3]<volumes[4]&&volumes[4]<volumes[5]&&volumes[4]/volumes[3]<=1.8&&volumes[5]/volumes[4]<=1.8&&out.volumeMultiple>=1.1&&out.volumeMultiple<=2);out.obvRising=Number(last(t.obv)>t.obv.at(-6)&&last(t.obv)>prev(t.obv));}
 if(n>=21&&out.volumeMultiple!==null)out.volumeBreakout20=Number(out.breakout20===1&&out.volumeMultiple>=1.5);
 if(n>=15)out.rsi=last(t.rsi);if(n>=16)out.rsiRebound30=cross(t.rsi,[30,30]);
 if(n>=20){out.bollWidth=(last(t.upper)-last(t.lower))/last(t.ma20)*100;out.cci=last(t.cci);}
 if(n>=14)out.atrPct=last(t.atr)/last(c)*100;
 return out;
}
export function enrichPeriod(row,bars,period){const result=calculateMetrics(bars),extra={};for(const[field,m]of Object.entries(library))if(m.period===period)extra[field]=result[m.metric];return {...row,...extra};}
