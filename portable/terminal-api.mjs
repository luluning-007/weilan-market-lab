import {afternoonMetrics,boardId,identifyAfternoon} from './afternoon.mjs';
import{firstAvailable}from './market-race.mjs';
import{liveMetrics}from './live-presets.mjs';
import{reboundDaily,reboundMorning}from './rebound.mjs';
import{scanScheduler}from'./scheduler.mjs';
import{labApi}from'./lab-api.mjs';
import{executionApi}from'./execution-api.mjs';
import{intelligenceApi}from'./intelligence-api.mjs';
import{BoundedCache,qualityReport}from'./resource-core.mjs';
import{cryptoGroups}from'./market-experience.mjs';
import{scanStore}from'./scan-store.mjs';
import{researchApi}from'./research-api.mjs';
import{scopeRows}from'./research-core.mjs';
import{library,requiredPeriods,ruleOperands,closedBars,enrichPeriod}from'./indicator-library.mjs';
import{spawn}from'node:child_process';import{randomUUID}from'node:crypto';
import{filterRows,validateRules,technical,enrichIndicators}from'./rules.mjs';import{cryptoTrade}from'./crypto-paper.mjs';
import{evaluate,defaults}from'../portable-core/engine.mjs';
export function terminalApi({get,put,root,python}){
 const cache=new BoundedCache(),states=new Map(),inflight=new Map(),jobs=new Map();let active=0;const queue=[];const feedLimit=process.env.FEED_CONCURRENCY==='1'?1:3;
 async function feed(body){if(queue.length>=20)throw Error('取数请求较多，请稍后重试');if(active>=feedLimit)await new Promise(resolve=>queue.push(resolve));active++;try{return await new Promise((resolve,reject)=>{const p=spawn(python,['-X','utf8','portable/feed.py'],{cwd:root,windowsHide:true});let out='',done=false;const finish=(e,v)=>{if(done)return;done=true;clearTimeout(timer);e?reject(e):resolve(v);};const timer=setTimeout(()=>{p.kill();finish(Error('请求超时；已停止本次任务'))},120000);p.stdout.on('data',x=>{if(done)return;out+=x;if(out.length>15000000){p.kill();finish(Error('响应超限'));}});p.stderr.on('data',()=>{});p.on('error',e=>finish(e));p.on('close',code=>{try{const j=JSON.parse(out);finish(code||j.error?Error(j.error||'请求失败'):null,j)}catch{finish(Error('行情返回格式错误'))}});p.stdin.end(JSON.stringify(body));});}finally{active--;queue.shift()?.();}}
 const savedScans=scanStore(get,put);
 function checkpoint(j){savedScans.save({...j,rows:undefined,result:filterRows(j.rows,j.rules)});}
 const cleanup=setInterval(()=>cache.prune(),60000);cleanup.unref();
 const research=researchApi({get,put,root,feed});
 async function history(m,code,period='1D',before=null){const key=`history:${m}:${code}:${period}:${before||'latest'}`;const saved=cache.get(key);if(saved&&Date.now()-saved.at<(before?3600000:15000))return saved.value;if(inflight.has(key))return inflight.get(key);const p=feed({action:'history',market:m,code,period,before}).then(value=>{if(cache.size>250){for(const k of cache.keys())if(k.startsWith('history:')){cache.delete(k);break;}}cache.set(key,{at:Date.now(),value});return value}).finally(()=>inflight.delete(key));inflight.set(key,p);return p;}

 const marketSnapshot=m=>{refresh(m);const s=state(m);return {...s.data,error:s.error}};
 async function executionQuote(m,code){const q=await detail(m,code,'1m');if(m==='crypto')return {...q,code};let cal=get('calendar-data');if(!cal||Date.now()-Date.parse(cal.fetchedAt)>86400000){try{cal={...await feed({action:'calendar',market:'a'}),fetchedAt:new Date().toISOString()};put('calendar-data',cal)}catch{cal=null;}}const day=new Date(Date.now()+8*3600000).toISOString().slice(0,10);return {...q,code,calendarVerified:Boolean(cal&&day>=cal.first&&day<=cal.last),isTradingDay:Boolean(cal?.dates.includes(day)),tradingDate:day};}
 const lab=labApi({get,put,history,marketSnapshot,quote:executionQuote});
 const execution=executionApi({get,put,quote:executionQuote});
 const intelligence=intelligenceApi({get,put,marketSnapshot,research:(action,url,b)=>research.handle(action,url,b),root,python});

 function state(m){if(!states.has(m))states.set(m,{data:get('market-cache:'+m),busy:false,error:null,next:0});return states.get(m);}
 function refresh(m){const s=state(m);if(s.busy||Date.now()<s.next)return;s.busy=true;s.next=Date.now()+(m==='a'?120000:15000);(m==='a'?firstAvailable(['tencent','sina','eastmoney'],provider=>feed({action:'universe',market:m,provider})):feed({action:'universe',market:m})).then(d=>{if(!Array.isArray(d.rows)||!d.rows.length)throw Error('空行情');s.data={...d,fetchedAt:new Date().toISOString()};put('market-cache:'+m,s.data);s.error=null;}).catch(e=>{s.error=e instanceof AggregateError?'三家数据源均失败：'+e.errors.map(x=>x.message).join('；'):e.message;s.next=Date.now()+60000;}).finally(()=>{s.busy=false;});}
 async function detail(m,code,period='1D'){const key=`detail:${m}:${code}:${period}`,ttl=period==='1D'?60000:15000;const saved=cache.get(key);if(saved&&Date.now()-saved.at<ttl)return saved.value;if(inflight.has(key))return inflight.get(key);const promise=feed({action:'detail',market:m,code,period}).then(v=>{const value={...v,fetchedAt:new Date().toISOString()};cache.set(key,{at:Date.now(),value});return value;}).finally(()=>inflight.delete(key));inflight.set(key,promise);return promise;}
 async function periodBars(m,code,period){const key=`bars:${m}:${code}:${period}`,saved=cache.get(key),ttl=period==='1D'?300000:15000;if(saved&&Date.now()-saved.at<ttl)return saved.value;if(inflight.has(key))return inflight.get(key);const promise=feed({action:'bars',market:m,code,period}).then(value=>{cache.set(key,{at:Date.now(),value});return value;}).finally(()=>inflight.delete(key));inflight.set(key,promise);return promise;}
 async function run(job,m,rules,rows){if(m==='a')rows=rows.map(r=>({...r,pmBoard:boardId(r.code)}));const base=filterRows(rows,rules.filter(r=>!technical.has(r.field)));job.candidates=base.passed.length+base.pending.length;const needed=rules.some(r=>technical.has(r.field));if(!needed){job.rows=rows;job.done=rows.length;job.status='done';job.finishedAt=new Date().toISOString();checkpoint(job);return;}
 const candidates=[...base.passed,...base.pending],updated=new Map();let index=0;
 const rebound=rules.some(r=>r.field.startsWith('rb')||(r.field==='formula'&&/\brb[A-Z]/.test(r.formula||'')));
 let flags=null,sectorData=null;
 if(rebound&&m==='a'){
  try{flags=await feed({action:'rebound-flags',market:'a'})}catch(e){job.errors.push({error:'停复牌资料不可用：'+e.message})}
  if(rules.some(r=>r.field==='rbSectorStrong'))try{sectorData=await research.handle('sectors',new URL('http://localhost/?kind=industry'),{})}catch(e){job.errors.push({error:'行业行情不可用：'+e.message})}
 }

 async function worker(){while(index<candidates.length&&!job.cancel){const row=candidates[index++];try{let enriched={...row,indicatorPeriods:{}};let completed=[],reboundBars=[];
 const operands=rules.flatMap(ruleOperands),legacyNeeded=operands.some(k=>technical.has(k)&&k!=='formula'&&!library[k]&&!k.startsWith('pm'));
 if(legacyNeeded){const d=await periodBars(m,row.code,'1D');reboundBars=d.bars||[];const today=job.startedAt?new Date(job.startedAt).toLocaleDateString('en-CA',{timeZone:'Asia/Shanghai'}):'';completed=closedBars(d.bars||[],m,'1D',job.startedAt).filter(b=>m==='crypto'||b.time.slice(0,10)<today);enriched={...enrichIndicators(enriched,completed),indicatorAt:completed.at(-1)?.time,indicatorSource:d.source};}
 if(m==='a'&&operands.some(k=>k.startsWith('pm'))){
 let data={bars:completed},q=null,minutes=[];const notes=[];
 try{const key='afternoon-day:'+row.code,entry=cache.get(key);if(entry&&Date.now()-entry.at<300000)data=entry.value;else{data=await feed({action:'afternoon-data',market:'a',code:row.code});cache.set(key,{at:Date.now(),value:data});}}catch(e){notes.push('前复权与成交额缺失：'+e.message)}
 try{q=await feed({action:'quote',market:'a',code:row.code});}catch(e){notes.push('最新报价缺失：'+e.message)}
 const needsMinutes=operands.some(k=>['pmHoldVwap','pmHigherLows','pmHoldBreak','pmMorningBreak','pmNoDump','pmVolume30','pmOpeningGain','pmBenchmarkRelative'].includes(k));
 if(needsMinutes)try{minutes=(await feed({action:'afternoon-data',market:'a',code:row.code,minute:true})).bars||[]}catch(e){notes.push('分钟线缺失：'+e.message)}
 const at=new Date().toISOString();
 Object.assign(enriched,afternoonMetrics({row:{...row,...(q?{price:q.price,gain:q.gain,amount:q.amount}:{} )},daily:data.bars||[],quote:q,minutes,at,evidence:data}));
 if(q){enriched.price=q.price;enriched.gain=q.gain;enriched.amount=q.amount;enriched.quoteAt=q.quoteAt;}
 enriched.afternoonEvidence={evaluatedAt:at,quoteAt:q?.quoteAt,source:data.source||'日线备用：未验证复权',missing:operands.filter(k=>k.startsWith('pm')&&enriched[k]==null),notes};
 }
 if(m==='a'&&rules.some(r=>r.field.startsWith('live')))Object.assign(enriched,liveMetrics(row,completed));
 for(const period of requiredPeriods(rules)){if(job.cancel)break;try{const data=await periodBars(m,row.code,period),bars=closedBars(data.bars||[],m,period,job.startedAt);enriched=enrichPeriod(enriched,bars,period);enriched.indicatorPeriods[period]={lastBarAt:bars.at(-1)?.time||null,barsCount:bars.length,source:data.source,evaluatedAt:job.startedAt,note:bars.length?(m==='crypto'?'已收盘K线；此时间为该根起始时间，收盘时间需加周期':'已收盘K线；此时间为该根结束时间'):'K线缺失、存在缺口或尚未收盘，无法确认'};}catch(e){job.errors.push({code:row.code,period,error:e.message});enriched.indicatorPeriods[period]={lastBarAt:null,barsCount:0,error:e.message};}}

 // Intraday shape needs exact turnover-based minute VWAP. Never substitute close*volume.
 if(rules.some(r=>['aboveVwap','relativeStrength','retest'].some(k=>r.field===k||(r.field==='formula'&&r.formula.includes(k))))){const minute=await detail(m,row.code,'1m');const b=minute.bars||[];
 if(m==='a'){
  const fresh=t=>Number.isFinite(Date.parse(t))&&Date.now()-Date.parse(t)>=0&&Date.now()-Date.parse(t)<120000;
  let benchmark=null;if(rules.some(r=>(r.field==='relativeStrength'||(r.field==='formula'&&r.formula.includes('relativeStrength')))))try{benchmark=await detail('a','000300.SH','1m')}catch{}
  enriched.relativeStrength=fresh(minute.quoteAt)&&benchmark&&fresh(benchmark.quoteAt)&&Number.isFinite(minute.gain)&&Number.isFinite(benchmark.gain)?Number(minute.gain>benchmark.gain):null;
  const evaluation=evaluate({...row,mainboard:Boolean(row.mainboard),st:Boolean(row.st),suspended:null,quoteAt:minute.quoteAt,price:minute.price,gain:minute.gain,daily:completed,minutes:b,benchmarkGain:Number.isFinite(minute.gain)?minute.gain-1:null},defaults,new Date().toISOString());
  const state=id=>{const s=evaluation.checks.find(x=>x.id===id)?.state;return s==='pass'?1:s==='fail'?0:null};
  enriched.aboveVwap=state(7);enriched.retest=state(8);
 }else{
  // Crypto VWAP is defined over the fetched complete 1m window, not an A-share trading day.
  const complete=closedBars(b,'crypto','1m',new Date().toISOString());let vol=0,amt=0;const line=complete.map(x=>{vol+=x.volume;amt+=x.amount;return {b:x,v:vol?amt/vol:null}});enriched.aboveVwap=line.length>=5&&Date.now()-Date.parse(complete.at(-1).time)>=60000&&Date.now()-Date.parse(complete.at(-1).time)<180000?Number(line.slice(-5).every(x=>x.v!=null&&x.b.close>=x.v)):null;
 }
 }
 if(rebound&&m==='a'){
  const day=new Date(Date.parse(job.startedAt)+8*3600000).toISOString().slice(0,10);
  const closed=xs=>xs.filter(x=>Number.isFinite(Date.parse(x.time))&&Date.parse(x.time)+300000<=Date.parse(job.startedAt));
  // Use same raw-price basis for the short decline and moving averages.
  const daily=closed(reboundBars);
  Object.assign(enriched,reboundDaily(row,daily,null,day));
  enriched.rbSuspended=flags?.day===day?Number(flags.codes.includes(row.code.slice(0,6))):null;
  const early=rules.filter(r=>['rbDecline3','rbAboveMa60','rbMa20Above60','rbSuspended'].includes(r.field));
  if(filterRows([enriched],early).excluded.length===0){
   try{const data=await feed({action:'rebound-evidence',market:'a',code:row.code});
    const precise=closed(data.bars||[]);
    const chosen=precise.length>=60?precise:daily;
    Object.assign(enriched,reboundDaily(row,chosen,data.listed,day));
    if(precise.length>=20)enriched.rbAmount20=reboundDaily(row,precise,data.listed,day).rbAmount20;
    enriched.reboundEvidence={source:data.source,lastDay:chosen.at(-1)?.time,errors:data.errors,listing:data.listed};
   }catch(e){enriched.reboundEvidence={errors:[e.message]};}
  }
  if(rules.some(r=>['rbMorning','rbRising','rbAboveVwap','rbSectorStrong'].includes(r.field))){
   const q=await feed({action:'quote',market:'a',code:row.code});let sector=null;
   // Never infer an industry from a similar label or substitute an untimed snapshot.
   if(sectorData&&!sectorData.stale&&sectorData.quoteAt){
    for(const entry of sectorData.rows){const members=await research.members(entry.id);if(members.codes.includes(row.code)){sector={...entry,quoteAt:sectorData.quoteAt};break;}}
   }
   Object.assign(enriched,reboundMorning(q,sector,new Date().toISOString()));
   enriched.reboundEvidence={...enriched.reboundEvidence,quoteAt:q.quoteAt,sector:sector?.name||null,sectorNote:sector?'行业成分核验':'行业源未提供可靠时间，所属行业强弱待确认'};
  }
 }
 updated.set(row.code,enriched);
 }catch(e){job.errors.push({code:row.code,error:e.message});}job.done++;job.rows=rows.map(r=>updated.get(r.code)||r);if(!job.savedAt||Date.now()-job.savedAt>5000){job.savedAt=Date.now();checkpoint(job);}}}
 await Promise.all([worker(),worker()]);job.status=job.cancel?'cancelled':'done';job.finishedAt=new Date().toISOString();checkpoint(job);
 }
 const scheduler=scanScheduler({get,put,run:(m,rules)=>{refresh(m);return handle({method:'POST'},new URL('http://localhost/api/terminal/scan'),{market:m,rules})},status:(m,id)=>handle({method:'GET'},new URL('http://localhost/api/terminal/scan?market='+m+'&id='+id),{})});
 const handle=async(req,url,b)=>{const m=(req.method==='GET'?url.searchParams.get('market'):b.market)||'a';if(!['a','crypto'].includes(m))throw Error('市场无效');const action=url.pathname.slice('/api/terminal/'.length);
 if(action==='schedule'){if(req.method==='POST'){validateRules(b.rules);return scheduler.save(m,b.rules,b.minutes,b.enabled===true)}return scheduler.read(m);}
 if(action.startsWith('lab-'))return lab.handle(action,url,b);
 if(action.startsWith('execution-'))return execution(action,url,b);
 if(action.startsWith('intelligence-'))return intelligence.handle(action,url,b);
 if(['sectors','members','news','skills','research-task','research-analyze'].includes(action))return research.handle(action,url,b);
 if(action==='resources'){if(req.method==='POST'&&b.clear)cache.clear();return {memory:process.memoryUsage(),cache:cache.stats(),active,feedLimit,queued:queue.length,quality:qualityReport(state(m).data,m)};}
 if(action==='market'){const s=state(m);refresh(m);return {...s.data,rows:s.data?.rows||[],updating:s.busy,error:s.error,nextRefreshAt:s.next,cacheAgeSeconds:s.data?Math.round((Date.now()-Date.parse(s.data.fetchedAt))/1000):null};}
 if(action==='history')return history(m,url.searchParams.get('code'),url.searchParams.get('period')||'1D',url.searchParams.get('before'));
 if(action==='detail')return detail(m,url.searchParams.get('code'),url.searchParams.get('period')||'1D');
 if(action==='a-quotes'){if(!Array.isArray(b.codes)||b.codes.length>100)throw Error('报价请求最多100只');return Object.fromEntries(await Promise.all(b.codes.map(async code=>[code,await feed({action:'paperquote',market:'a',code})])));}
 if(action==='rules'){if(req.method==='PUT'){validateRules(b.rules);put('custom-rules:'+m,b.rules);}return {rules:get('custom-rules:'+m)};}
 if(action==='scan'&&req.method==='POST'){const rules=validateRules(b.rules),s=state(m);if(!s.data)throw Error('尚未取得全市场行情，请等待行情连接');const snapshotAge=Date.now()-Date.parse(s.data.fetchedAt);if(s.error||!Number.isFinite(snapshotAge)||snapshotAge<0||snapshotAge>(m==='a'?300000:90000))throw Error('行情缓存过期或上游失败，暂不能开始新筛选');if([...jobs.values()].some(j=>j.status==='running'))throw Error('已有技术筛选运行，可先取消');if(jobs.size>=3){const oldest=jobs.keys().next().value;jobs.delete(oldest);}let scanRows=s.data.rows,scope=null;if(b.sector){if(m!=='a')throw Error('行业筛选只支持A股');const member=await research.members(b.sector);scanRows=scopeRows(scanRows,member.codes);scope={id:b.sector,expected:member.expected,covered:scanRows.length,membershipAt:member.fetchedAt};}if(b.cryptoGroup){const group=cryptoGroups.find(g=>g.id===b.cryptoGroup);if(m!=='crypto'||!group)throw Error('加密主题无效');scanRows=scanRows.filter(r=>group.coins.includes(r.code.split('-')[0]));scope={id:group.name,expected:scanRows.length,covered:scanRows.length};}const j={id:randomUUID(),market:m,rules,scope,rows:scanRows,status:'running',done:0,candidates:0,errors:[],source:s.data.source,fetchedAt:s.data.fetchedAt,startedAt:new Date().toISOString()};j.strategy=m==='a'?identifyAfternoon(rules):null;jobs.set(j.id,j);checkpoint(j);put('custom-rules:'+m,rules);run(j,m,rules,scanRows).catch(e=>{j.status='failed';j.errors.push({error:e.message});checkpoint(j)});return {id:j.id};}
 if(action==='scans'){return {items:savedScans.list(m).map(s=>{const j=jobs.get(s.id)||s;return {id:j.id,status:j.status,startedAt:j.startedAt,finishedAt:j.finishedAt,rules:j.rules,scope:j.scope,done:j.done,strategy:j.strategy};})};}
 if(action==='scan'&&req.method==='GET'){const id=url.searchParams.get('id')||savedScans.latest(m)?.id;if(!id)return {empty:true};const j=jobs.get(id);if(j){if(j.market!==m)throw Error('任务市场不匹配');return {...j,rows:undefined,result:filterRows(j.rows,j.rules)};}const saved=savedScans.read(id);if(!saved||saved.market!==m)throw Error('任务不存在或市场不匹配');return saved;}
 if(action==='cancel'){const j=jobs.get(b.id);if(j)j.cancel=true;return {ok:true};}
 if(action==='crypto-paper'){let a=get('crypto-paper');if(req.method==='GET')return {account:a};if(b.action==='create'){if(!Number.isFinite(b.initial)||b.initial<1||b.initial>1e9)throw Error('初始资金须在1–10亿USDT之间');if(a&&!b.confirm)throw Error('重置需确认');if(a)put('archive:'+randomUUID(),a);a={initial:b.initial,cash:b.initial,positions:{},fills:[],realized:0};put('crypto-paper',a);return {account:a};}if(!a)throw Error('请先创建加密模拟账户');if(b.action==='trade'){if(a.fills.some(f=>f.id===b.id))return {account:a};const q=await detail('crypto',b.code,'1m');a=cryptoTrade(get('crypto-paper'),b,q);put('crypto-paper',a);return {account:a};}}
 throw Error('未知终端接口');
 };return handle;
}

