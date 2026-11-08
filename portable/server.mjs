import{deploymentConfig}from './deployment.mjs';
import {cachedProbe} from './probe-cache.mjs';
import {terminalApi} from './terminal-api.mjs';
import http from 'node:http';
import {DatabaseSync} from 'node:sqlite';
import {randomUUID,timingSafeEqual} from 'node:crypto';
import {spawn} from 'node:child_process';
import {existsSync,mkdirSync,readFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {defaults,evaluate} from '../portable-core/engine.mjs';
import {demoStocks,DEMO_ASOF} from '../portable-core/demo.mjs';
import {configSchema} from '../portable-core/validation.mjs';
import {createAccount,trade,summary,advanceDemo,demoQuote} from '../portable-core/paper.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');process.chdir(root);
const deployment=deploymentConfig();
const host=process.env.HOST||'127.0.0.1',port=Number(process.env.PORT||8787),password=process.env.APP_PASSWORD;
if(!['127.0.0.1','localhost','::1'].includes(host)&&(!password||password.length<16))throw Error('非本机部署必须设置至少16位APP_PASSWORD，并使用HTTPS反向代理');
const data=path.resolve(process.env.DATA_DIR||'data');mkdirSync(data,{recursive:true});
const db=new DatabaseSync(path.join(data,'weilan.sqlite'));db.exec('PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS kv (key TEXT PRIMARY KEY, value TEXT NOT NULL)');
const get=(k,fallback=null)=>{const r=db.prepare('SELECT value FROM kv WHERE key=?').get(k);return r?JSON.parse(r.value):fallback;};
const put=(k,v)=>db.prepare('INSERT INTO kv VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').run(k,JSON.stringify(v));
const python=process.env.PYTHON_PATH||(process.platform==='win32'?'.venv/Scripts/python.exe':'.venv/bin/python');let marketBusy=false,scanBusy=false;
for(const m of ['a','crypto']){if(!get('scan-index:'+m)){const saved=db.prepare("SELECT value FROM kv WHERE key LIKE 'custom-scan:%'").all().map(r=>JSON.parse(r.value)).filter(j=>j.market===m).sort((a,b)=>Date.parse(b.startedAt)-Date.parse(a.startedAt));put('scan-index:'+m,saved.slice(0,30).map(j=>j.id));}}
const terminal=terminalApi({get,put,root,python});
async function market(body){if(marketBusy)throw Error('行情请求正在运行，请稍后重试');marketBusy=true;try{return await new Promise((resolve,reject)=>{const p=spawn(python,['-X','utf8','portable/market.py'],{cwd:root,windowsHide:true,env:{...process.env,PYTHONIOENCODING:'utf-8'}});let output='',done=false;const finish=(err,value)=>{if(done)return;done=true;clearTimeout(timer);err?reject(err):resolve(value);};const timer=setTimeout(()=>{p.kill();finish(Error('行情请求超时，未保存扫描；没有用部分数据冒充完整扫描'));},180000);p.stdout.on('data',c=>{output+=c;if(output.length>40000000){p.kill();finish(Error('行情响应过大'));}});p.stderr.on('data',()=>{});p.on('error',()=>finish(Error('无法启动Python行情服务，请运行安装启动脚本')));p.on('close',code=>{try{const v=JSON.parse(output);finish(code||v.error?Error(v.error||'行情请求失败'):null,v);}catch{finish(Error('行情服务未返回有效结果'));}});p.stdin.end(JSON.stringify(body));});}finally{marketBusy=false;}}
let health=null,lastLiveScan=0;
const diagnose=cachedProbe(async()=>{const result=await market({action:'probe'});return result;});
const demoQuotes=(a=get('paper:demo')||createAccount(100000,'demo'))=>Object.fromEntries(demoStocks().map(s=>[s.code,demoQuote(s.code,s.name,s.price,a)]));
const publicPaper=a=>a?{account:a,metrics:summary(a,get('marks:'+a.mode,{}))}:{account:null,metrics:null};
function transaction(fn){db.exec('BEGIN IMMEDIATE');try{const v=fn();db.exec('COMMIT');return v;}catch(e){db.exec('ROLLBACK');throw e;}}
async function api(req,url,b){const key=url.pathname.slice(5),method=req.method;
 if(key==='deployment'&&method==='GET')return {ephemeral:deployment.ephemeral};
 if(key.startsWith('terminal/'))return terminal(req,url,b);
 if(key==='settings'){if(method==='GET')return {config:get('config',defaults)};if(method==='PUT'){const c=configSchema.parse(b.config);put('config',c);return {config:c};}}
 if(key==='connection'){if(method==='GET')return {configured:true,profileVerified:false,ready:health?.checks?.[0]?.ok===true,status:health?.status||'unchecked',provider:'AKShare',portable:true,message:health?.message||'本地程序已安装，数据源尚未检测；不代表行情可用。',health};if(method==='POST'){health=await diagnose();return health;}}
 if(key==='scans'&&method==='GET')return {runs:db.prepare("SELECT value FROM kv WHERE key LIKE 'scan:%' ORDER BY rowid DESC LIMIT 50").all().map(r=>{const {results,config,...s}=JSON.parse(r.value);return s;})};
 if(key.startsWith('scans/')&&method==='GET'){const r=get('scan:'+key.slice(6));if(!r)throw Error('记录不存在');return r;}
 if(key==='scans'&&method==='POST'){if(scanBusy)throw Error('已有扫描进行中');const config=configSchema.parse(b.config);if(!['demo','live'].includes(b.mode))throw Error('无效模式');if(b.mode==='live'){if(Date.now()-lastLiveScan<60000)throw Error('为减少限流，真实扫描至少间隔60秒');lastLiveScan=Date.now();}scanBusy=true;try{const input=b.mode==='demo'?{stocks:demoStocks(),asOf:DEMO_ASOF,coverage:'18只虚构演示股票'}:await market({action:'scan',config,skipEnrichment:health?.eastmoneyLimited===true&&Date.now()<health.retryAt});const results=input.stocks.map(s=>evaluate(s,config,input.asOf)).sort((a,b)=>b.score-a.score);const r={id:randomUUID(),mode:b.mode,config,createdAt:new Date().toISOString(),asOf:input.asOf,coverage:input.coverage,total:results.length,passed:results.filter(s=>s.status==='passed').length,pending:results.filter(s=>s.status==='pending').length,results};put('scan:'+r.id,r);return r;}finally{scanBusy=false;}}
 if(key==='watchlist'){let items=get('watch',[]);if(method==='POST'){if(!/^(DEMO\d{3}|\d{6}\.(SH|SZ))$/.test(b.code)||!['live','demo'].includes(b.mode))throw Error('无效代码');items=items.filter(x=>!(x.code===b.code&&x.mode===b.mode));if(!b.remove)items.push({code:b.code,name:String(b.name).slice(0,60),mode:b.mode});put('watch',items);}return {items};}
 if(key==='paper'){const mode=method==='GET'?url.searchParams.get('mode')||'demo':b.mode;if(!['demo','live'].includes(mode))throw Error('无效模式');const k='paper:'+mode;
  if(method==='GET')return publicPaper(get(k));
  if(method==='POST'){
   if(b.action==='create')return transaction(()=>{const old=get(k);if(old&&!b.confirm)throw Error('已有账户：重置前需要确认');if(old)put('archive:'+randomUUID(),old);const a=createAccount(b.initial,mode);put(k,a);put('marks:'+mode,mode==='demo'?demoQuotes():{});return publicPaper(a);});
   let a=get(k);if(!a)throw Error('请先创建模拟账户');
   if(b.action==='advance'){a=advanceDemo(a);put(k,a);put('marks:'+mode,demoQuotes(a));return publicPaper(a);}
   if(b.action==='refresh'){const codes=[...new Set(a.lots.map(l=>l.code))];const q=mode==='demo'?demoQuotes():codes.length?await terminal({method:'POST'},new URL('http://localhost/api/terminal/a-quotes'),{market:'a',codes}):{};put('marks:'+mode,q);return publicPaper(get(k));}
   if(b.action==='trade'){if(a.fills.some(f=>f.id===b.id))return publicPaper(a);if(!/^(DEMO\d{3}|(60|00)\d{4}\.(SH|SZ))$/.test(b.code))throw Error('仅支持沪深主板');const quotes=mode==='demo'?demoQuotes():await terminal({method:'POST'},new URL('http://localhost/api/terminal/a-quotes'),{market:'a',codes:[b.code]});const q=quotes[b.code];if(!q)throw Error('未取得有效行情');return transaction(()=>{a=get(k);const next=trade(a,b,q,mode==='demo'?q.time:new Date().toISOString());put(k,next);put('marks:'+mode,{...get('marks:'+mode,{}),...quotes});return publicPaper(next);});}
  }
 }
 if(key==='backup'&&method==='GET')return {format:'weilan-portable-v1',createdAt:new Date().toISOString(),records:db.prepare('SELECT key,value FROM kv').all().map(r=>({key:r.key,value:JSON.parse(r.value)}))};
 throw Error('接口或操作不存在');
}
const server=http.createServer(async(req,res)=>{res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Cache-Control','no-store');res.setHeader('X-Frame-Options','DENY');
 try{const allowedHosts=new Set([`127.0.0.1:${port}`,`localhost:${port}`,deployment.publicHost].filter(Boolean));if(!allowedHosts.has(req.headers.host)){res.writeHead(403);return res.end('Host not allowed');}
 if(req.url==='/healthz'&&['GET','HEAD'].includes(req.method)){res.writeHead(200,{'Content-Type':'application/json'});return res.end(JSON.stringify({ok:true}));}
 if(password){let supplied='';try{supplied=Buffer.from((req.headers.authorization||'').replace(/^Basic /,''),'base64').toString().split(':').slice(1).join(':');}catch{}const x=Buffer.from(supplied),y=Buffer.from(password);if(x.length!==y.length||!timingSafeEqual(x,y)){res.writeHead(401,{'WWW-Authenticate':'Basic realm="Weilan"'});return res.end('Login required');}}
 const url=new URL(req.url,`http://${req.headers.host}`);if(url.pathname.startsWith('/api/')){let b={};if(!['GET','HEAD'].includes(req.method)){const permitted=[`http://${req.headers.host}`,deployment.publicOrigin].filter(Boolean);if(!permitted.includes(req.headers.origin))throw Error('请求来源不匹配');if(!req.headers['content-type']?.includes('application/json'))throw Error('请求格式错误');let chunks='',size=0;for await(const c of req){size+=c.length;if(size>20000)throw Error('请求过大');chunks+=c;}b=JSON.parse(chunks);if(!b||Array.isArray(b)||typeof b!=='object')throw Error('无效请求');}const result=await api(req,url,b);res.writeHead(200,{'Content-Type':'application/json;charset=utf-8'});return res.end(JSON.stringify(result));}
 const base=path.join(root,'portable-dist');let f=path.resolve(base,'.'+decodeURIComponent(url.pathname));if(!f.startsWith(base+path.sep)||!existsSync(f)||!path.extname(f))f=path.join(base,'index.html');res.writeHead(200,{'Content-Type':({'.html':'text/html;charset=utf-8','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png'})[path.extname(f)]||'application/octet-stream'});res.end(readFileSync(f));
 }catch(e){res.writeHead(400,{'Content-Type':'application/json;charset=utf-8'});res.end(JSON.stringify({error:e.name==='ZodError'?'参数校验失败':e.message}));}});
server.listen(port,host,()=>console.log(`尾澜独立版：http://${host}:${port} · 数据库 ${path.join(data,'weilan.sqlite')}`));

