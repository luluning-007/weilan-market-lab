export class BoundedCache{
 constructor({maxEntries=120,maxBytes=32*1024*1024,ttl=300000,clock=Date.now}={}){this.map=new Map();this.maxEntries=maxEntries;this.maxBytes=maxBytes;this.ttl=ttl;this.clock=clock;this.bytes=0;this.evicted=0;}
 delete(k){const v=this.map.get(k);if(!v)return false;this.bytes-=v.bytes;return this.map.delete(k)}
 prune(){for(const[k,v]of this.map)if(v.expires<=this.clock())this.delete(k)}
 get(k){const e=this.map.get(k);if(!e)return undefined;if(e.expires<=this.clock()){this.delete(k);return undefined}this.map.delete(k);this.map.set(k,e);return e.value}
 has(k){return this.get(k)!==undefined}
 set(k,value){this.prune();this.delete(k);const bytes=Buffer.byteLength(JSON.stringify(value),'utf8');if(bytes>this.maxBytes)return this;while(this.map.size>=this.maxEntries||this.bytes+bytes>this.maxBytes){this.delete(this.map.keys().next().value);this.evicted++}this.map.set(k,{value,bytes,expires:this.clock()+this.ttl});this.bytes+=bytes;return this}
 clear(){this.map.clear();this.bytes=0}
 keys(){this.prune();return this.map.keys()}
 get size(){this.prune();return this.map.size}
 stats(){this.prune();return{entries:this.map.size,estimatedBytes:this.bytes,maxBytes:this.maxBytes,maxEntries:this.maxEntries,ttlSeconds:this.ttl/1000,evicted:this.evicted}}
}
export function qualityReport(snapshot,market,now=Date.now()){
 const rows=snapshot?.rows||[],unique=new Set(rows.map(r=>r.code)).size,age=(now-Date.parse(snapshot?.fetchedAt))/1000;
 const timestampMissing=rows.filter(r=>!Number.isFinite(Date.parse(r.quoteAt))).length;
 const invalidPrices=rows.filter(r=>!Number.isFinite(r.price)||r.price<=0).length;
 const warnings=[];if(timestampMissing)warnings.push(`${timestampMissing}条没有完整行情时间，抓取时间不能代替报价时间`);if(rows.length!==snapshot?.expected)warnings.push('返回数量与上游预计数量不一致或预计数量未知');if(unique!==rows.length)warnings.push('存在重复证券/交易对');if(invalidPrices)warnings.push('存在无效价格');const fresh=Number.isFinite(age)&&age>=0&&age<=(market==='a'?300:90);if(!fresh)warnings.push('快照抓取时间已过期或未知');
 return{market,count:rows.length,unique,expected:snapshot?.expected??null,duplicates:rows.length-unique,invalidPrices,timestampMissing,fresh,cacheAgeSeconds:Number.isFinite(age)?Math.round(age):null,source:snapshot?.source,fetchedAt:snapshot?.fetchedAt,warnings,limits:market==='a'?['快照刷新最短120秒，不是逐笔推送','A股图表及默认历史为不复权；公司行为前后不直接比较','分钟历史受公开源窗口限制，不能保证全市场完整历史','未接入交易所授权L2与完整交易日历；休市判定不能仅靠工作日']:['仅OKX现货宇宙，不等于全球所有资产','默认行情快照至少15秒间隔，不是逐笔推送','日K按UTC划分，页面北京时间；跨源报价可能不同']};
}
