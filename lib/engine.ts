export const defaults = { minGain:3,maxGain:5,minRatio:1,minTurnover:5,maxTurnover:10,minCap:50,maxCap:200,maxRatio:3,pressureGap:3,holdMinutes:5,retestTolerance:0.3,confirmMinutes:3,windowStart:'14:20',windowEnd:'14:45',maxAge:120,strictTrend:false,excludeST:true };
export type Config = typeof defaults;
export type Bar = {time:string;open:number;high:number;low:number;close:number;volume:number;amount:number};
export type Stock = {code:string;name:string;sector:string;mainboard:boolean;st:boolean|null;suspended:boolean|null;price:number|null;gain:number|null;ratio:number|null;turnover:number|null;cap:number|null;quoteAt:string;daily:Bar[];minutes:Bar[];benchmarkGain:number|null};
export type Check = {id:number;name:string;state:'pass'|'fail'|'unknown';detail:string;required:boolean};
export type Result = Stock & {checks:Check[];status:'passed'|'excluded'|'pending';score:number;vwap:number|null};
export function chinaTime(t:string){return new Date(new Date(t).getTime()+8*3600000).toISOString().slice(0,16);}
const num=(n:unknown):n is number=>typeof n==='number'&&Number.isFinite(n);
const mean=(a:number[])=>a.reduce((s,n)=>s+n,0)/a.length;
export function evaluate(stock:Stock,c:Config,asOf:string):Result {
 const checks:Check[]=[];
 const add=(id:number,name:string,ok:boolean|null,detail:string,required=true)=>checks.push({id,name,state:ok===null?'unknown':ok?'pass':'fail',detail,required});
 const span=(n:number|null,min:number,max:number)=>num(n)?n>=min&&n<=max:null;
 const date=chinaTime(asOf).slice(0,10), cutoff=new Date(asOf).getTime();
 const age=(cutoff-new Date(stock.quoteAt).getTime())/1000;
 const fresh=Number.isFinite(age)&&age>=0&&age<=c.maxAge;
 const eligible=stock.mainboard&&!stock.suspended&&!(c.excludeST&&stock.st);
 const eligibilityKnown=stock.suspended!==null&&(!c.excludeST||stock.st!==null)&&num(stock.price)&&stock.price>0;
 add(1,'主板与涨幅',!eligible?false:!fresh||!eligibilityKnown?null:span(stock.gain,c.minGain,c.maxGain),!eligible?'非主板、停牌或被排除的ST':!eligibilityKnown?'停牌或ST状态未取得':!fresh?'行情时间缺失、超前或已过期':`涨幅 ${stock.gain??'缺失'}% · 区间 ${c.minGain}–${c.maxGain}%`);
 add(2,'量比',fresh&&num(stock.ratio)?stock.ratio>=c.minRatio:null,`量比 ${stock.ratio??'缺失'} · 至少 ${c.minRatio}`);
 add(3,'换手率',fresh?span(stock.turnover,c.minTurnover,c.maxTurnover):null,`换手 ${stock.turnover??'缺失'}% · 区间 ${c.minTurnover}–${c.maxTurnover}%`);
 add(4,'流通市值',fresh?span(stock.cap,c.minCap,c.maxCap):null,`流通市值 ${stock.cap??'缺失'} 亿 · 区间 ${c.minCap}–${c.maxCap} 亿`);
 const daily=stock.daily.filter(b=>chinaTime(b.time).slice(0,10)<date).sort((a,b)=>Date.parse(a.time)-Date.parse(b.time));
 const last=daily.slice(-3).map(b=>b.volume);
 add(5,'温和放量',fresh&&last.length===3&&last.every(v=>num(v)&&v>0)&&num(stock.ratio)?last[0]<last[1]&&last[1]<last[2]&&stock.ratio>=c.minRatio&&stock.ratio<=c.maxRatio:null,`过去3个完整交易日成交量递增，盘中量比 ${c.minRatio}–${c.maxRatio}；仅为可调形态定义`);
 let trend:boolean|null=null, detail='至少需要61个完整交易日及当前价格';
 if(daily.length>=61&&num(stock.price)&&stock.price>0&&daily.slice(-61).every(b=>num(b.close)&&num(b.high))){
   const close=daily.map(b=>b.close); const ma=(n:number,shift=0)=>mean(close.slice(-n-shift,shift?-shift:undefined));
   const arranged=ma(5)>ma(10)&&ma(10)>ma(20)&&[5,10,20].every(n=>ma(n)>ma(n,1));
   const overhead=daily.slice(-60).map(b=>b.high).filter(h=>h>stock.price!);
   const gap=overhead.length?(Math.min(...overhead)/stock.price-1)*100:Infinity;
   trend=arranged&&gap>=c.pressureGap;detail=`完整日线 MA5 ${ma(5).toFixed(2)} / MA10 ${ma(10).toFixed(2)} / MA20 ${ma(20).toFixed(2)}；60日上方高点距离 ${gap===Infinity?'无上方高点':gap.toFixed(2)+'%'}（压力近似）`;
 }
 add(6,'均线与上方压力',trend,detail,c.strictTrend);
 const bars=stock.minutes.filter(b=>Date.parse(b.time)<=cutoff&&chinaTime(b.time).slice(0,10)===date).sort((a,b)=>Date.parse(a.time)-Date.parse(b.time));
 const timeMap=new Set(bars.map(b=>chinaTime(b.time).slice(11)));
 const end=chinaTime(asOf).slice(11);let complete=bars.length>0;
 for(let m=571;m<=900;m++){if(m>690&&m<=780)continue;const h=`${String(Math.floor(m/60)).padStart(2,'0')}:${String(m%60).padStart(2,'0')}`;if(h>end)break;if(!timeMap.has(h))complete=false;}
 if(timeMap.size!==bars.length||bars.some(b=>![b.open,b.close,b.high,b.low,b.volume,b.amount].every(num)||b.volume<0||b.amount<0))complete=false;
 let vol=0,amt=0;const line=bars.map(b=>{vol+=b.volume;amt+=b.amount;return vol>0?amt/vol:null;});
 const vwap=complete?line.at(-1)??null:null;
 const held=bars.length>=c.holdMinutes&&bars.slice(-c.holdMinutes).every((b,i)=>{const v=line[bars.length-c.holdMinutes+i];return num(v)&&v>0&&b.close>=v;});
 add(7,'站稳均价 · 强于大盘',fresh&&complete&&num(vwap)&&vwap>0&&num(stock.benchmarkGain)&&num(stock.gain)?held&&stock.gain>stock.benchmarkGain:null,complete?`最近${c.holdMinutes}根完整分钟收盘≥当日累计成交均价；沪深300 ${stock.benchmarkGain??'缺失'}%`:'分钟序列不完整；不以局部数据替代全天均价');
 let confirmed=false, confirmedTime='', high=-Infinity;
 if(complete&&num(vwap)&&vwap>0){
  for(let i=0;i<bars.length;i++){
   const b=bars[i],clock=chinaTime(b.time).slice(11);const breakout=i>0&&b.high>high&&clock>=c.windowStart&&clock<=c.windowEnd; high=Math.max(high,b.high);
   if(!breakout)continue;
   for(let j=i+1;j<bars.length;j++){
    const v=line[j];if(!num(v)||v<=0)continue;
    const near=Math.abs(bars[j].low/v-1)*100<=c.retestTolerance&&bars[j].close>=v;
    if(!near||j+c.confirmMinutes>bars.length)continue;
    const heldAfter=bars.slice(j,j+c.confirmMinutes).every((x,k)=>num(line[j+k])&&x.close>=line[j+k]!);
    const stillHolding=bars.slice(j).every((x,k)=>num(line[j+k])&&x.close>=line[j+k]!);
    if(heldAfter&&stillHolding){confirmed=true;confirmedTime=chinaTime(bars[j+c.confirmMinutes-1].time).slice(11);break;}
   }if(confirmed)break;
  }
 }
 add(8,'新高回踩确认',fresh&&complete&&num(vwap)&&vwap>0?(confirmed?true:end>c.windowEnd?false:null):null,confirmed?`${confirmedTime} 确认：窗口内新高→后续回踩均价±${c.retestTolerance}%→连续${c.confirmMinutes}根分钟站稳且此后未失守`:`${c.windowStart}–${c.windowEnd}创新日高；顺序确认尚未完成或数据不足`);
 const required=checks.filter(x=>x.required);
 const status=required.some(x=>x.state==='fail')?'excluded':required.some(x=>x.state==='unknown')?'pending':'passed';
 return {...stock,minutes:bars,daily,checks,status,score:checks.filter(x=>x.state==='pass').length,vwap};
}
