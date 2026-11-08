export const mainstream=['BTC','ETH','SOL','XRP','BNB','DOGE','ADA','TRX','LINK','AVAX','LTC','BCH','DOT','SUI','TON'];
export const cryptoGroups=[{id:'core',name:'主流观察',coins:mainstream},{id:'l1',name:'公链',coins:['BTC','ETH','SOL','BNB','ADA','AVAX','SUI','TON','TRX','DOT','NEAR','APT']},{id:'defi',name:'DeFi',coins:['UNI','AAVE','MKR','SKY','CRV','COMP','LDO','JUP','RAY']},{id:'meme',name:'Meme',coins:['DOGE','SHIB','PEPE','BONK','WIF','FLOKI']},{id:'infra',name:'基础设施 / 扩容',coins:['LINK','ARB','OP','POL','FIL','ICP','GRT']}];
export function rankRows(input,market,mode='amount',quote='USDT'){
 const rows=input.filter(r=>market!=='crypto'||r.quoteCurrency===quote);
 const rank=r=>mainstream.indexOf(r.code.split('-')[0]);
 return [...rows].sort((a,b)=>{if(mode==='mainstream'){const x=rank(a),y=rank(b);if(x!==y)return (x<0?999:x)-(y<0?999:y);}const key=mode==='mainstream'?'amount':mode;const x=a[key],y=b[key];return (Number.isFinite(y)?y:-Infinity)-(Number.isFinite(x)?x:-Infinity)||a.code.localeCompare(b.code)});
}
const base=()=>[{field:'usdt',op:'eq',value:1},{field:'amount',op:'gte',value:5000000}];
export const cryptoPresets=[
 {id:'liquid',name:'流动性观察池',description:'USDT现货，24小时成交额至少500万USDT；只缩小研究范围，不判断买卖方向。',rules:base()},
 {id:'trend',name:'4小时趋势 + 1小时动能',description:'4小时EMA20在EMA50上方且价格在EMA20上方；1小时MACD多头、RSI 50–70。适合研究趋势延续，震荡时可能反复失效。',rules:[...base(),{field:'h4EmaTrend',op:'eq',value:1},{field:'h1MacdBull',op:'eq',value:1},{field:'h1Rsi',op:'between',value:50,max:70}]},
 {id:'breakout',name:'1小时放量突破',description:'收盘突破此前20根高点，成交量至少为前5根均量的1.5倍；ATR占价格不超过5%。突破可能失败，阈值可编辑。',rules:[...base(),{field:'h1VolumeBreakout20',op:'eq',value:1},{field:'h1AtrPct',op:'lte',value:5}]},
 {id:'rebound',name:'30分钟超卖反弹观察',description:'RSI上穿30、收盘重回布林下轨之上。只捕捉反弹迹象，下跌趋势可能继续；多个事件同时出现会很少。',rules:[...base(),{field:'m30RsiRebound30',op:'eq',value:1},{field:'m30BollReboundLower',op:'eq',value:1}]}
];
