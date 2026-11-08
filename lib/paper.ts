export type Quote={code:string;name:string;price:number;time:string;tradeDate:string;open:boolean;source:string;tradable:boolean};
type Lot={code:string;name:string;quantity:number;cost:number;date:string};
type Order={id:string;side:'buy'|'sell';code:string;quantity:number;reason?:string;scanId?:string};
type Fill=Order&{time:string;price:number;gross:number;fee:number;realized:number;source:string};
export type Account={initial:number;cash:number;mode:'live'|'demo';lots:Lot[];fills:Fill[];realized:number;revision:number;demoStep?:number};
const round=(v:number)=>Math.round((v+Number.EPSILON)*100)/100;
export function advanceDemo(a:Account):Account{if(a.mode!=='demo')throw Error('只能推进虚构练习时间');return {...a,demoStep:(a.demoStep||0)+1,revision:a.revision+1};}
export function demoQuote(code:string,name:string,base:number,a:Account):Quote{let date=new Date('2026-11-06T06:40:00Z');const step=a.demoStep||0;for(let i=0;i<step;i++){date.setUTCDate(date.getUTCDate()+1);while([0,6].includes(date.getUTCDay()))date.setUTCDate(date.getUTCDate()+1);}const n=Number(code.replace('DEMO',''));let price=base;for(let d=1;d<=step;d++)price*=1+Math.sin(n*17+d*31)*.025;const day=date.toISOString().slice(0,10);return {code,name,price:round(price),time:day+'T14:40:00+08:00',tradeDate:day,open:true,tradable:true,source:'虚构练习 · 人工生成价格，不用于验证策略收益'};}
export function createAccount(initial:number,mode:'live'|'demo'):Account{if((!Number.isFinite(initial)||initial<1||initial>1000000000||Math.abs(initial*100-Math.round(initial*100))>0.00001)||!['live','demo'].includes(mode))throw Error('请选择有效的资金与模式');return {initial,cash:initial,mode,lots:[],fills:[],realized:0,revision:0};}
export function trade(account:Account,order:Order,q:Quote,now:string):Account{
 if(typeof order.id!=='string'||!order.id||order.id.length>100)throw Error('订单编号无效');
 if(account.fills.some(f=>f.id===order.id))return account;
 if(account.fills.length>=2000)throw Error('本账户达到2000笔记录上限，请导出并新建账户');
 if(!['buy','sell'].includes(order.side)||!Number.isSafeInteger(order.quantity)||order.quantity<=0||order.quantity%100!==0)throw Error('数量必须为100股的正整数倍');
 if(order.code!==q.code||!Number.isFinite(q.price)||q.price<=0)throw Error('缺少有效报价');
 if((account.mode==='demo')!==q.code.startsWith('DEMO'))throw Error('演示与真实行情账户模式不能混用');
 if(!q.open)throw Error('当前不在可模拟成交的连续交易时段，或交易日历未确认');
 if(!q.tradable)throw Error('停牌、ST、新股或涨跌停等状态不适合本简化成交模型');
 const age=Date.parse(now)-Date.parse(q.time);if(!Number.isFinite(age)||age<0||age>120000)throw Error('行情过期或时间不可验证，拒绝模拟成交');
 if(!/^\d{4}-\d{2}-\d{2}$/.test(q.tradeDate))throw Error('交易日期无效');
 const a=structuredClone(account);const price=round(q.price*(order.side==='buy'?1.0005:.9995));const gross=round(price*order.quantity);
 // 模型参数：佣金万三且最低5元，双边过户费十万分之一，卖出印花税万五，单边滑点5bp。
 const fee=round(Math.max(5,gross*.0003)+gross*.00001+(order.side==='sell'?gross*.0005:0));let realized=0;
 if(order.side==='buy'){if(a.cash<gross+fee)throw Error('可用资金不足（含手续费）');a.cash=round(a.cash-gross-fee);a.lots.push({code:q.code,name:q.name,quantity:order.quantity,cost:round(gross+fee),date:q.tradeDate});}
 else{const available=a.lots.filter(l=>l.code===q.code&&l.date<q.tradeDate).reduce((n,l)=>n+l.quantity,0);if(available<order.quantity)throw Error('可卖持仓不足：A股T+1，当日买入次交易日才可卖出');let remain=order.quantity,cost=0;for(const l of a.lots){if(l.code!==q.code||l.date>=q.tradeDate||!remain)continue;const n=Math.min(remain,l.quantity),used=round(l.cost*n/l.quantity);cost+=used;l.cost=round(l.cost-used);l.quantity-=n;remain-=n;}a.lots=a.lots.filter(l=>l.quantity>0);a.cash=round(a.cash+gross-fee);realized=round(gross-fee-cost);a.realized=round(a.realized+realized);}
 a.revision++;a.fills.push({...order,reason:String(order.reason??'').slice(0,500),scanId:String(order.scanId??'').slice(0,100),time:q.time,price,gross,fee,realized,source:q.source});return a;
}
export function summary(a:Account,quotes:Record<string,Quote>){const positions=Array.from(new Set(a.lots.map(l=>l.code))).map(code=>{const lots=a.lots.filter(l=>l.code===code),quantity=lots.reduce((n,l)=>n+l.quantity,0),cost=round(lots.reduce((n,l)=>n+l.cost,0)),q=quotes[code];const value=q&&Number.isFinite(q.price)?round(quantity*q.price):null;return {code,name:lots[0].name,quantity,cost,price:q?.price??null,quoteAt:q?.time??null,value,pnl:value===null?null:round(value-cost),available:q?lots.filter(l=>l.date<q.tradeDate).reduce((n,l)=>n+l.quantity,0):null};});const unpriced=positions.filter(p=>p.value===null).length;const equity=unpriced?null:round(a.cash+positions.reduce((n,p)=>n+(p.value??0),0));const sold=a.fills.filter(f=>f.side==='sell');return {positions,unpriced,equity,profit:equity===null?null:round(equity-a.initial),returnPct:equity===null?null:(equity/a.initial-1)*100,realized:a.realized,winRate:sold.length?sold.filter(f=>f.realized>0).length/sold.length*100:null,sells:sold.length};}

