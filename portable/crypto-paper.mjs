const round=n=>Math.round(n*1e8)/1e8;
export function cryptoTrade(a,o,q,now=Date.now()){
 if(typeof o.id!=='string'||!o.id||o.id.length>100)throw Error('委托编号无效');
 if(a.fills.some(x=>x.id===o.id))return a;
 if(a.fills.length>=2000)throw Error('记录达到上限，请导出并重置');
 if(!['buy','sell'].includes(o.side)||!Number.isFinite(o.quantity)||o.quantity<1e-8||o.quantity>1e9)throw Error('请输入有效币数量（最小0.00000001）');
 if(!o.code.endsWith('-USDT'))throw Error('模拟账户以USDT计价，仅支持USDT现货对');
 const age=now-Date.parse(q.quoteAt);if(!Number.isFinite(age)||age<0||age>30000||!Number.isFinite(q.price)||q.price<=0)throw Error('报价超过30秒或无效，拒绝模拟成交');
 const next=structuredClone(a),p=q.price*(o.side==='buy'?1.0005:.9995),gross=p*o.quantity,fee=gross*.001;let realized=0;
 const position=next.positions[o.code]||{quantity:0,cost:0};
 if(o.side==='buy'){if(gross+fee>next.cash)throw Error('USDT模拟余额不足');next.cash=round(next.cash-gross-fee);position.quantity=round(position.quantity+o.quantity);position.cost+=gross+fee;}
 else{if(o.quantity>position.quantity+1e-10)throw Error('可卖现货数量不足，不支持裸卖空');const cost=position.cost*o.quantity/position.quantity;position.quantity=round(position.quantity-o.quantity);position.cost-=cost;next.cash=round(next.cash+gross-fee);realized=gross-fee-cost;next.realized+=realized;}
 if(position.quantity>0)next.positions[o.code]=position;else delete next.positions[o.code];
 next.fills.push({id:o.id,code:o.code,side:o.side,quantity:o.quantity,price:p,fee,realized,time:q.quoteAt,source:'OKX · 市价简化模拟',reason:String(o.reason||'').slice(0,500)});return next;
}
