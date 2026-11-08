export const finite=v=>typeof v==='number'&&Number.isFinite(v);
export const average=a=>a.reduce((s,x)=>s+x,0)/a.length;
export function cross(a,b,up=true){const [ap,ac]=a.slice(-2),[bp,bc]=b.slice(-2);if(![ap,ac,bp,bc].every(finite))return null;return Number(up?ap<=bp&&ac>bc:ap>=bp&&ac<bc);}
export function indicators(bars){
 const c=bars.map(b=>b.close),n=c.length,empty=()=>Array(n).fill(null);
 const names=['ma3','ma5','ma10','ma15','ma20','ma30','ma60','ema20','ema50','rsi','dif','dea','macd','upper','lower','k','d','j','atr','obv','cci'];
 if(bars.some(b=>!['close','high','low','volume'].every(k=>finite(b[k]))||b.close<=0||b.high<b.low||b.volume<0))return Object.fromEntries(names.map(k=>[k,empty()]));
 const ma=p=>c.map((_,i)=>i<p-1?null:average(c.slice(i-p+1,i+1)));
 const ema=(a,p)=>{let v=a[0]??0;return a.map(x=>v+=(x-v)*2/(p+1));};
 const e12=ema(c,12),e26=ema(c,26),dif=c.map((_,i)=>e12[i]-e26[i]),dea=ema(dif,9);
 let up=0,down=0;const rsi=c.map((x,i)=>{if(!i)return null;const delta=x-c[i-1];if(i<=14){up+=Math.max(delta,0)/14;down+=Math.max(-delta,0)/14;}else{up=(up*13+Math.max(delta,0))/14;down=(down*13+Math.max(-delta,0))/14;}return i<14?null:down===0?(up===0?50:100):100-100/(1+up/down);});
 const ma20=ma(20),std=c.map((_,i)=>i<19?null:Math.sqrt(average(c.slice(i-19,i+1).map(x=>(x-ma20[i])**2))));
 const k=empty(),d=empty(),j=empty();let kv=50,dv=50;
 for(let i=8;i<n;i++){const window=bars.slice(i-8,i+1),hi=Math.max(...window.map(x=>x.high)),lo=Math.min(...window.map(x=>x.low));const rsv=hi===lo?50:(c[i]-lo)/(hi-lo)*100;kv=(2*kv+rsv)/3;dv=(2*dv+kv)/3;k[i]=kv;d[i]=dv;j[i]=3*kv-2*dv;}
 const tr=bars.map((b,i)=>i?Math.max(b.high-b.low,Math.abs(b.high-c[i-1]),Math.abs(b.low-c[i-1])):b.high-b.low);let av=null;const atr=tr.map((v,i)=>{if(i<13)return null;av=i===13?average(tr.slice(0,14)):(av*13+v)/14;return av;});
 let ob=0;const obv=bars.map((b,i)=>{if(i)ob+=Math.sign(b.close-c[i-1])*b.volume;return ob;});
 const tp=bars.map(b=>(b.high+b.low+b.close)/3);const cci=tp.map((v,i)=>{if(i<19)return null;const window=tp.slice(i-19,i+1),mean=average(window),dev=average(window.map(x=>Math.abs(x-mean)));return dev===0?0:(v-mean)/(.015*dev);});
 return {ema20:ema(c,20).map((v,i)=>i<19?null:v),ema50:ema(c,50).map((v,i)=>i<49?null:v),ma3:ma(3),ma5:ma(5),ma10:ma(10),ma15:ma(15),ma20,ma30:ma(30),ma60:ma(60),rsi,dif,dea,macd:dif.map((x,i)=>i<33?null:2*(x-dea[i])),upper:ma20.map((x,i)=>x==null?null:x+2*std[i]),lower:ma20.map((x,i)=>x==null?null:x-2*std[i]),k,d,j,atr,obv,cci};
}
