import type {Bar,Stock} from './engine';
export const DEMO_ASOF='2026-11-06T14:40:00+08:00';
export function demoStocks():Stock[]{
 return Array.from({length:18},(_,i)=>{
  const base=10+i*2.8;
  const daily:Bar[]=Array.from({length:65},(_,d)=>{const close=base*(.8+d*.0028);return {time:new Date(Date.UTC(2026,7,1+d,7)).toISOString(),open:close*.996,close,high:close*1.005,low:close*.99,volume:800000+d*20000,amount:close*(800000+d*20000)};});
  let cumulative=0,volume=0;
  const minutes:Bar[]=[];
  for(let m=571;m<=880;m++){
   if(m>690&&m<=780)continue;
   const k=minutes.length;let close=base*(1.01+Math.min(k,200)*.00014+Math.sin(k*.25)*.001);
   let high=close*1.001,low=close*.999;
   const v=20000+(k%7)*600;
   let avg=volume?cumulative/volume:close;
   if(m===860){close=base*1.05;high=close*1.002;low=close*.998;}
   if(m>860){close=avg*1.001;high=close*1.001;low=avg;}
   cumulative+=close*v;volume+=v;
   minutes.push({time:`2026-11-06T${String(Math.floor(m/60)).padStart(2,'0')}:${String(m%60).padStart(2,'0')}:00+08:00`,open:close*.999,high,low,close,volume:v,amount:close*v});
  }
  const sectors=['先进制造','消费电子','电力设备','基础化工','医药生物','汽车零部件'];
  const names=['澄海制造','云岚电子','星河能源','远山材料','青禾医药','启辰工业'];
  const s:Stock={code:`DEMO${String(i+1).padStart(3,'0')}`,name:`${names[i%6]}${i>=6?' '+(Math.floor(i/6)+1):''}`,sector:sectors[i%6],mainboard:true,st:false,suspended:false,price:Number(minutes.at(-1)!.close.toFixed(2)),gain:3.15+(i%6)*.31,ratio:1.12+(i%5)*.23,turnover:5.4+(i%5)*.63,cap:58+i*7,quoteAt:DEMO_ASOF,benchmarkGain:.72,daily,minutes};
  if(i===5||i===12)s.gain=6.3;if(i===6)s.ratio=.8;if(i===7)s.turnover=11.2;if(i===8)s.cap=230;if(i===9)s.ratio=null;if(i===10)s.minutes=[];if(i===11)s.daily=daily.slice(0,10);if(i===13)s.quoteAt='2026-11-06T14:00:00+08:00';if(i===14)s.turnover=3.4;
  return s;
 });
}
