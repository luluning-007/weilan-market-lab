"""Bounded public market requests. No authentication, proxies or restriction bypass."""
import requests,json,re,sys,datetime,concurrent.futures,time
from zoneinfo import ZoneInfo
from urllib.parse import urlparse

def domestic_url(url):
 host=(urlparse(url).hostname or "").lower()
 return any(host==d or host.endswith("."+d) for d in ("qq.com","gtimg.cn","sina.com.cn","sinajs.cn","sina.cn","eastmoney.com"))
TZ=ZoneInfo('Asia/Shanghai')
def num(v):
 try:
  n=float(v);return n if abs(n)<float('inf') else None
 except (ValueError,TypeError):return None
def fetch(url,params=None):
 for attempt in range(2):
  try:
   # Domestic feeds must not inherit the Windows overseas proxy.
   with requests.Session() as session:
    session.trust_env=not domestic_url(url)
    r=session.get(url,params=params,timeout=(5,12),headers={'Referer':'https://finance.sina.com.cn/','User-Agent':'WeilanMarketLab/3.0'});r.raise_for_status();return r
  except (requests.exceptions.Timeout,requests.exceptions.ConnectionError):
   if attempt:raise
   time.sleep(0.5)
def board(code):return '主板' if code.startswith(('60','00')) else '科创板' if code.startswith('68') else '创业板' if code.startswith('30') else '北交所'
def normalize(code):return code[2:]+'.'+code[:2].upper()
def tx_market():
 url='https://proxy.finance.qq.com/cgi/cgi-bin/rank/hs/getBoardRankList'
 def page(offset):
  j=fetch(url,{'_appver':'11.17.0','board_code':'aStock','sort_type':'price','direct':'down','offset':offset,'count':200}).json()
  if j.get('code')!=0:raise ValueError('Tencent rejected request')
  return j['data']
 first=page(0);total=int(first['total']);raw=first['rank_list']
 if not 1000<total<15000:raise ValueError('Unexpected universe size')
 # Two connections maximum; no blind retries on upstream failures.
 with concurrent.futures.ThreadPoolExecutor(2) as pool:
  for p in pool.map(page,range(200,total,200)):raw+=p['rank_list']
 unique={r['code']:r for r in raw}
 if len(unique)<total:raise ValueError(f'Incomplete universe {len(unique)}/{total}')
 rows=[]
 for s,r in unique.items():
  c=s[2:];rows.append(dict(code=normalize(s),name=r['name'],board=board(c),mainboard=int(c.startswith(('60','00'))),st=int('ST' in r['name'].upper()),price=num(r['zxj']),gain=num(r['zdf']),ratio=num(r['lb']),turnover=num(r['hsl']),cap=num(r['ltsz']),amount=(num(r['turnover']) or 0)*10000,volume=(num(r['volume']) or 0)*100,quoteAt=None))
 return dict(rows=rows,expected=total,source='腾讯证券公开行情',coverage='沪深京 A 股；已校验上游分页总数，非交易所名册审计',timestampNote='该快照接口未提供逐股行情时间；抓取时间不等于报价时间')
def sina_market():
 # Backup is a different provider; fields absent from it remain null.
 base='https://vip.stock.finance.sina.com.cn/quotes_service/api/json_v2.php/Market_Center.'
 total=int(re.search(r'\d+',fetch(base+'getHQNodeStockCount',{'node':'hs_a'}).text).group())
 if not 1000<total<15000:raise ValueError('Unexpected Sina universe size')
 def page(p):
  batch=fetch(base+'getHQNodeData',{'page':p,'num':80,'sort':'symbol','asc':1,'node':'hs_a','symbol':'','_s_r_a':'page'}).json()
  if not isinstance(batch,list):raise ValueError('Incomplete Sina page')
  return batch
 raw=[]
 with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
  for batch in pool.map(page,range(1,(total+79)//80+1)):raw+=batch
 unique={r['symbol']:r for r in raw}
 if len(unique)<total:raise ValueError('Incomplete Sina universe')
 return dict(rows=[dict(code=normalize(s),name=r['name'],board=board(s[2:]),mainboard=int(s[2:].startswith(('60','00'))),st=int('ST' in r['name'].upper()),price=num(r['trade']),gain=num(r['changepercent']),ratio=None,turnover=num(r.get('turnoverratio')),cap=num(r.get('nmc'))/10000 if num(r.get('nmc')) is not None else None,amount=num(r.get('amount')),volume=num(r.get('volume')),quoteAt=None) for s,r in unique.items()],expected=total,source='新浪财经公开行情（备用）',coverage='新浪 A 股列表；按上游总数校验分页',timestampNote='仅有时分秒，无法确认完整报价日期；量比缺失，不判定该条件通过')
def eastmoney_market():
 url='https://82.push2.eastmoney.com/api/qt/clist/get'
 params={'pn':1,'pz':10000,'po':1,'np':1,'fltt':2,'invt':2,'fid':'f12','fs':'m:0 t:6,m:0 t:80,m:1 t:2,m:1 t:23,m:0 t:81 s:2048','fields':'f2,f3,f5,f6,f8,f10,f12,f13,f14,f21'}
 data=fetch(url,params).json().get('data') or {};total=data.get('total');raw=data.get('diff')
 if not isinstance(total,int) or not 1000<total<15000 or not isinstance(raw,list):raise ValueError('东方财富行情格式不完整')
 rows={}
 for r in raw:
  code=str(r.get('f12',''));market=r.get('f13')
  if not re.fullmatch(r'\d{6}',code) or market not in (0,1):continue
  suffix='SH' if market==1 else ('BJ' if code.startswith(('4','8','92')) else 'SZ');name=str(r.get('f14') or '')
  cap=num(r.get('f21'));v=num(r.get('f5'))
  rows[code+'.'+suffix]=dict(code=code+'.'+suffix,name=name,board=board(code),mainboard=int(code.startswith(('60','00'))),st=int('ST' in name.upper()),price=num(r.get('f2')),gain=num(r.get('f3')),ratio=num(r.get('f10')),turnover=num(r.get('f8')),cap=cap/100000000 if cap is not None else None,amount=num(r.get('f6')),volume=v*100 if v is not None else None,quoteAt=None)
 if len(rows)<total:raise ValueError('东方财富返回数量不完整')
 return dict(rows=list(rows.values()),expected=total,source='东方财富公开行情',coverage='东方财富接口返回数量校验，非交易所名册审计',timestampNote='上游未提供逐股完整行情时间；抓取时间不等于报价时间')
def crypto_market():
 j=fetch('https://www.okx.com/api/v5/market/tickers',{'instType':'SPOT'}).json()
 if j.get('code')!='0' or not j.get('data'):raise ValueError('OKX empty/rejected')
 rows=[]
 for r in j['data']:
  p=num(r['last']);o=num(r['open24h'])
  if p is None:continue
  rows.append(dict(code=r['instId'],name=r['instId'],board='现货',price=p,gain=(p/o-1)*100 if o else None,amount=num(r['volCcy24h']),volume=num(r['vol24h']),high=num(r['high24h']),low=num(r['low24h']),quoteAt=datetime.datetime.fromtimestamp(int(r['ts'])/1000,TZ).isoformat(),quoteCurrency=r['instId'].split('-')[-1],usdt=int(r['instId'].endswith('-USDT'))))
 return dict(rows=rows,expected=len(j['data']),source='OKX 公开现货行情',coverage='OKX 返回的全部现货交易对；不等于全球全部加密资产',timestampNote='涨跌幅及成交量为滚动24小时；成交额单位为该交易对报价币')
def a_quote(code):
 symbol=code[-2:].lower()+code[:6]
 text=fetch('https://hq.sinajs.cn/list='+symbol).text
 x=text.split('="')[1].split('"')[0].split(',')
 if len(x)<32 or not num(x[3]):raise ValueError('No valid Sina quote')
 return dict(name=x[0],price=num(x[3]),gain=(float(x[3])/float(x[2])-1)*100 if num(x[2]) else None,high=num(x[4]),low=num(x[5]),open=num(x[1]),previous=num(x[2]),volume=num(x[8]),amount=num(x[9]),quoteAt=x[30]+'T'+x[31]+'+08:00',source='新浪财经报价',bids=[[num(x[11+i*2]),num(x[10+i*2])] for i in range(5)],asks=[[num(x[21+i*2]),num(x[20+i*2])] for i in range(5)])
def a_bars(code,period):
 symbol=code[-2:].lower()+code[:6]
 if period=='1D':
  # Raw/unadjusted prices for chart and calculations; disclose corporate-action boundary.
  j=fetch('https://proxy.finance.qq.com/ifzqgtimg/appstock/app/newfqkline/get',{'param':f'{symbol},day,,,180,'}).json()
  raw=j['data'][symbol]['day'];bars=[dict(time=r[0]+'T15:00:00+08:00',open=float(r[1]),close=float(r[2]),high=float(r[3]),low=float(r[4]),volume=float(r[5])*100,amount=None) for r in raw]
  return bars,'腾讯日线 · 不复权'
 p={'1m':'1','5m':'5','15m':'15','30m':'30','1H':'60'}[period]
 text=fetch('https://quotes.sina.cn/cn/api/jsonp_v2.php/=/CN_MarketDataService.getKLineData',{'symbol':symbol,'scale':p,'ma':'no','datalen':240}).text
 raw=json.loads(text.split('=(',1)[1].rsplit(');',1)[0])
 bars=[dict(time=r['day'].replace(' ','T')+'+08:00',open=float(r['open']),close=float(r['close']),high=float(r['high']),low=float(r['low']),volume=float(r['volume']),amount=num(r.get('amount'))) for r in raw]
 return bars,'新浪分钟线 · 不复权；缺成交额时不计算精确VWAP'
def crypto_bars(code,period):
 params={'instId':code,'bar':{'1D':'1Dutc','1H':'1H','4H':'4H','15m':'15m','30m':'30m','5m':'5m','1m':'1m'}[period],'limit':180}
 j=fetch('https://www.okx.com/api/v5/market/candles',params).json()
 if j.get('code')!='0':raise ValueError('OKX candles unavailable')
 bars=[dict(time=datetime.datetime.fromtimestamp(int(r[0])/1000,TZ).isoformat(),open=float(r[1]),high=float(r[2]),low=float(r[3]),close=float(r[4]),volume=float(r[5]),amount=float(r[7]),complete=r[8]=='1') for r in reversed(j['data'])]
 return bars
def crypto_detail(code,period):
 bars=crypto_bars(code,period)
 ticker=fetch('https://www.okx.com/api/v5/market/ticker',{'instId':code}).json()['data'][0]
 book=fetch('https://www.okx.com/api/v5/market/books',{'instId':code,'sz':5}).json()['data'][0]
 return dict(bars=bars,source='OKX',price=float(ticker['last']),quoteAt=datetime.datetime.fromtimestamp(int(ticker['ts'])/1000,TZ).isoformat(),bids=[[float(x[0]),float(x[1])] for x in book['bids']],asks=[[float(x[0]),float(x[1])] for x in book['asks']],bookAt=datetime.datetime.fromtimestamp(int(book['ts'])/1000,TZ).isoformat())
def afternoon_data(code,minute=False):
 if not re.fullmatch(r'\d{6}\.(SH|SZ|BJ)',code):raise ValueError('Invalid stock')
 secid=('1.' if code.endswith('.SH') else '0.')+code[:6]
 j=fetch('https://push2his.eastmoney.com/api/qt/stock/kline/get',{'secid':secid,'klt':5 if minute else 101,'fqt':0 if minute else 1,'lmt':1000 if minute else 180,'end':datetime.datetime.now(TZ).strftime('%Y%m%d'),'fields1':'f1,f2,f3,f4,f5,f6','fields2':'f51,f52,f53,f54,f55,f56,f57'}).json()
 raw=(j.get('data') or {}).get('klines') or []
 if not raw:raise ValueError('No adjusted daily bars')
 bars=[]
 for line in raw:
  x=line.split(',')
  bars.append(dict(time=(x[0].replace(' ','T')+':00+08:00') if minute else x[0]+'T15:00:00+08:00',open=num(x[1]),close=num(x[2]),high=num(x[3]),low=num(x[4]),volume=num(x[5])*100,amount=num(x[6])))
 return dict(bars=bars,adjusted=not minute,source='东方财富5分钟不复权 / 真实成交额' if minute else '东方财富前复权日线 / 真实成交额；仅供当前筛选，不可直接用于历史时点回测')

def main(b):
 action=b.get('action');market=b.get('market')
 if action in ('sectors','members','news'):
  import research_feed as research
  return research.sectors(b.get('kind','industry')) if action=='sectors' else research.members(b.get('sector','')) if action=='members' else research.news(b.get('source','sina'))
 if market not in ('a','crypto'):raise ValueError('Invalid market')
 if action=='afternoon-data' and market=='a':return afternoon_data(b.get('code',''),b.get('minute') is True)
 if action=='rebound-flags' and market=='a':
  from rebound_feed import flags
  return flags()
 if action=='calendar':
  import akshare as ak
  frame=ak.tool_trade_date_hist_sina();dates=[str(v)[:10] for v in frame.iloc[:,0]]
  return dict(dates=dates,first=min(dates),last=max(dates),source='AKShare / 新浪交易日历')
 if action=='history':
  from chart_history import history
  return history(market,b.get('code',''),b.get('period','1D'),b.get('before'))
 if action=='universe':
  if market=='crypto':return crypto_market()
  if b.get('provider'):
   providers={'tencent':tx_market,'sina':sina_market,'eastmoney':eastmoney_market}
   if b['provider'] not in providers:raise ValueError('不支持的数据源')
   return providers[b['provider']]()
  providers=[('新浪',sina_market),('腾讯',tx_market)] if b.get('preferredSource')=='sina' else [('腾讯',tx_market),('新浪',sina_market)]
  errors=[]
  for label,provider in providers:
   try:
    result=provider()
    if errors:result['warnings']=errors+['已切换备用来源，缺失字段不补造']
    return result
   except Exception as e:errors.append(label+'失败：'+type(e).__name__)
  raise ValueError('；'.join(errors)+'；两家全市场接口均未返回完整数据')
 code=b.get('code','');period=b.get('period','1D')
 if period not in ('1D','1H','4H','30m','15m','5m','1m'):raise ValueError('Invalid period')
 if market=='crypto':
  if not re.fullmatch(r'[A-Z0-9]{1,20}-[A-Z0-9]{1,12}',code):raise ValueError('Invalid pair')
  if action=='bars':return dict(bars=crypto_bars(code,period),source='OKX · 已标注K线完成状态')
  return crypto_detail(code,period)
 if not re.fullmatch(r'\d{6}\.(SH|SZ|BJ)',code):raise ValueError('Invalid stock')
 if action=='rebound-evidence':
  from rebound_feed import evidence
  return evidence(code)
 if action=='bars':
  bars,source=a_bars(code,period);return dict(bars=bars,source=source)
 quote=a_quote(code)
 if action=='quote':return quote
 if action=='paperquote':
  now=datetime.datetime.now(TZ);clock=now.strftime('%H:%M');bars,_=a_bars(code,'1m');days,_=a_bars(code,'1D');last=bars[-1] if bars else None
  fresh=last is not None and 0<=(now-datetime.datetime.fromisoformat(last['time'])).total_seconds()<=120 and last['volume']>0
  opened=now.weekday()<5 and ('09:31'<=clock<'11:30' or '13:01'<=clock<'14:57') and quote['quoteAt'][:10]==now.date().isoformat()
  tradable=fresh and len(days)>=30 and code[:2] in ('60','00') and 'ST' not in quote['name'].upper() and '退' not in quote['name'] and quote['gain'] is not None and abs(quote['gain'])<9.5 and all(x[0] and x[1] for x in [quote['bids'][0],quote['asks'][0]])
  return dict(code=code,name=quote['name'],price=quote['price'],time=quote['quoteAt'],tradeDate=now.date().isoformat(),open=opened,tradable=bool(tradable),source='新浪最新报价 · 验证分钟成交与至少30根日线 · 简化模拟')
 try:bars,source=a_bars(code,period);quote.update(bars=bars,chartSource=source)
 except Exception as e:quote.update(bars=[],chartError=type(e).__name__+'：K线暂不可用')
 return quote
if __name__=='__main__':
 try:print(json.dumps(main(json.load(sys.stdin)),ensure_ascii=False,allow_nan=False))
 except Exception as e:print(json.dumps({'error':type(e).__name__+'：公开行情请求失败；保留缓存，不伪造数据'},ensure_ascii=False));sys.exit(1)

