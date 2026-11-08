const fee=.001, valid=n=>Number.isFinite(n)&&n>0;
export function executionAccount(initial,market){if(!valid(initial)||initial>1e10)throw Error('初始资金无效');return {market,cash:initial,initial,positions:{},orders:[],fills:[],seen:{}};}
export function executionStep(input,action,b,q,now=Date.now()){
 const a=structuredClone(input);const open=()=>a.orders.filter(o=>o.remaining>0&&!o.cancelled);const reserved=()=>open().filter(o=>o.side==='buy').reduce((s,o)=>s+o.remaining*o.cap*(1+fee),0);
 if(action==='cancel'){const o=a.orders.find(o=>o.id===b.id);if(!o)throw Error('委托不存在');o.cancelled=true;return a;}
 if(action==='order'){const old=a.orders.find(o=>o.id===b.id);if(old){if(['code','side','type','quantity','cap','price'].some(k=>old[k]!==b[k]))throw Error('委托编号已用于不同参数');return a;}}
 if(action==='order'){
 if(typeof b.id!=='string'||!b.id||b.id.length>100||!['buy','sell'].includes(b.side)||!['market','limit','stop'].includes(b.type)||!valid(b.quantity)||b.quantity>1e9||!valid(b.cap))throw Error('委托参数无效：必须指定成交价格上限/保护价');
 if(a.orders.length>=2000)throw Error('委托数量达到上限');
 if(a.market==='a'){if(!/^(60\d{4}\.SH|00\d{4}\.SZ)$/.test(b.code)||b.quantity%100)throw Error('仅支持主板100股整数手');}else if(!/^[A-Z0-9]{2,20}-USDT$/.test(b.code))throw Error('仅支持USDT现货');
 if(b.type!=='market'&&!valid(b.price))throw Error('触发/限价无效');
 if(b.side==='buy'&&b.quantity*b.cap*(1+fee)>a.cash-reserved())throw Error('可用资金不足（含冻结资金）');
 const p=a.positions[b.code]||{quantity:0,lots:[]};if(b.side==='sell'&&b.quantity>p.quantity-open().filter(o=>o.side==='sell'&&o.code===b.code).reduce((s,o)=>s+o.remaining,0))throw Error('可用持仓不足');
 a.orders.push({id:b.id,code:b.code,side:b.side,type:b.type,quantity:b.quantity,cap:b.cap,price:b.price,triggered:false,cancelled:false,remaining:b.quantity,createdAt:new Date(now).toISOString()});return a;
 }
 if(action!=='match')throw Error('未知操作');if(typeof b.code!=='string'||!(a.market==='a'?/^(60\d{4}\.SH|00\d{4}\.SZ)$/:/^[A-Z0-9]{2,20}-USDT$/).test(b.code))throw Error('代码无效');
 if(q?.code&&q.code!==b.code)throw Error('报价代码不匹配');const age=now-Date.parse(q?.quoteAt);if(!Number.isFinite(age)||age<0||age>30000||!valid(q.price))throw Error('报价无效或超过30秒');
 const day=new Date(now+8*3600000).toISOString().slice(0,10),minute=new Date(now+8*3600000).toISOString().slice(11,16);
 if(a.market==='a'&&(new Date(Date.parse(q.quoteAt)+8*3600000).toISOString().slice(0,10)!==day||q.tradingDate!==day||q.calendarVerified!==true||q.isTradingDay!==true||!((minute>='09:30'&&minute<'11:30')||(minute>='13:00'&&minute<'15:00'))))throw Error('A股交易日历未核验或不在连续竞价时段，拒绝撮合');
 const key=b.code;if(Date.parse(q.quoteAt)<=Number(a.seen[key]||0))return a;if(a.fills.length>=10000)throw Error('成交记录达到上限');
 const ask=q.asks?.[0],bid=q.bids?.[0];if(!ask||!bid||bid[0]>ask[0]||![ask[0],ask[1],bid[0],bid[1]].every(valid))throw Error('缺少真实买一卖一价格及数量，拒绝推测深度');
 let buys=ask[1]*.1,sells=bid[1]*.1;a.seen[key]=Date.parse(q.quoteAt);
 for(const o of open().filter(o=>o.code===b.code)){if(a.fills.length>=10000)break;
 const px=o.side==='buy'?ask[0]:bid[0];if(o.type==='stop'&&!o.triggered){o.triggered=o.side==='buy'?q.price>=o.price:q.price<=o.price;if(!o.triggered)continue;}
 if(o.type==='limit'&&(o.side==='buy'?px>o.price:px<o.price))continue;
 if(o.side==='buy'?px>o.cap:px<o.cap)continue;
 const p=a.positions[o.code]||{quantity:0,lots:[]};let n=Math.min(o.remaining,o.side==='buy'?buys:sells);
 if(o.side==='sell'&&a.market==='a')n=Math.min(n,p.lots.filter(l=>l.day<day).reduce((s,l)=>s+l.quantity,0));
 if(a.market==='a')n=Math.floor(n/100)*100;else n=Math.floor(n*1e8)/1e8;if(n<=0)continue;
 const cost=n*px,charge=cost*fee;if(o.side==='buy'){a.cash-=cost+charge;p.quantity+=n;const lot=p.lots.find(l=>l.day===day);if(lot)lot.quantity+=n;else p.lots.push({quantity:n,day});buys-=n;}else{a.cash+=cost-charge;p.quantity-=n;let left=n;for(const l of p.lots){if(a.market==='a'&&l.day>=day)continue;const take=Math.min(left,l.quantity);l.quantity-=take;left-=take;}sells-=n;}
 p.lots=p.lots.filter(l=>l.quantity>0);a.positions[o.code]=p;o.remaining-=n;a.fills.push({id:o.id,code:o.code,side:o.side,quantity:n,price:px,fee:charge,time:q.quoteAt});
 }return a;
}
export function executionApi({get,put,quote}){let busy=false;return async(action,url,b={})=>{if(!action.startsWith('execution-'))return undefined;if(busy)throw Error('撮合处理中，请稍后');busy=true;try{const market=b.market||url.searchParams.get('market')||'crypto';if(!['a','crypto'].includes(market))throw Error('市场无效');const k='advanced-execution:'+market;let a=get(k);if(action==='execution-state')return {account:a};if(action==='execution-create'){if(a)throw Error('账户已存在，禁止覆盖');a=executionAccount(b.initial,market);}else{if(!a)throw Error('请先创建账户');const op=action.slice(10);a=executionStep(a,op,b,op==='match'?await quote(market,b.code):null);}put(k,a);return {account:a};}finally{busy=false;}};}

