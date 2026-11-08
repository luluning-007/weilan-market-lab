"""Chart-only paginated history. Never changes screener indicator windows."""
import datetime,re
from feed import fetch,TZ

def history(market,code,period,before=None):
 if market=='a' and period=='4H':raise ValueError('4H is crypto-only')
 if period not in ('1m','5m','15m','30m','1H','4H','1D','1W','1M'):raise ValueError('Invalid history period')
 stamp=None
 if before:
  if not re.fullmatch(r'\d{10,14}',str(before)):raise ValueError('Invalid history cursor')
  stamp=int(before)
  if not 0<stamp<4102444800000:raise ValueError('Invalid history cursor')
 if market=='crypto':
  if not re.fullmatch(r'[A-Z0-9]{1,20}-[A-Z0-9]{1,12}',code):raise ValueError('Invalid pair')
  p={'instId':code,'bar':{'1D':'1Dutc','1W':'1Wutc','1M':'1Mutc'}.get(period,period),'limit':100}
  if stamp:p['after']=str(stamp)
  j=fetch('https://www.okx.com/api/v5/market/history-candles',p).json()
  if j.get('code')!='0':raise ValueError('OKX history unavailable')
  raw=j.get('data',[])
  bars=[dict(time=datetime.datetime.fromtimestamp(int(r[0])/1000,TZ).isoformat(),open=float(r[1]),high=float(r[2]),low=float(r[3]),close=float(r[4]),volume=float(r[5]),amount=float(r[7]),complete=r[8]=='1') for r in raw if not stamp or int(r[0])<stamp]
  source='OKX 历史K线';more=bool(bars)
  note='按交易所可用历史分页；并非保证自上市起完整覆盖。日/周/月K按UTC切分，图中时间显示北京时间；时间为K线起始。'
 elif market=='a':
  if not re.fullmatch(r'\d{6}\.(SH|SZ|BJ)',code):raise ValueError('Invalid stock')
  symbol=code[-2:].lower()+code[:6]
  if period in ('1D','1W','1M'):
   scale={'1D':'day','1W':'week','1M':'month'}[period]
   end=(datetime.datetime.fromtimestamp(stamp/1000,TZ).date()-datetime.timedelta(days=1)).isoformat() if stamp else ''
   j=fetch('https://proxy.finance.qq.com/ifzqgtimg/appstock/app/newfqkline/get',{'param':f'{symbol},{scale},,{end},640,'}).json()
   if j.get('code')!=0:raise ValueError('Tencent history unavailable')
   raw=j.get('data',{}).get(symbol,{}).get(scale,[])
   bars=[dict(time=r[0]+'T15:00:00+08:00',open=float(r[1]),close=float(r[2]),high=float(r[3]),low=float(r[4]),volume=float(r[5])*100,amount=None) for r in raw]
   source='腾讯历史K线 · 不复权';more=len(raw)>=640
   note='不复权，除权跳空会影响涨跌幅与指标；向前分页至数据源边界，不声称覆盖全部上市历史。日线时间为当日收盘；周/月时间为源返回日期。'
  else:
   import json
   p={'symbol':symbol,'scale':{'1m':1,'5m':5,'15m':15,'30m':30,'1H':60}[period],'ma':'no','datalen':1023}
   text=fetch('https://quotes.sina.cn/cn/api/jsonp_v2.php/=/CN_MarketDataService.getKLineData',p).text
   raw=json.loads(text.split('=(',1)[1].rsplit(');',1)[0])
   bars=[dict(time=r['day'].replace(' ','T')+'+08:00',open=float(r['open']),high=float(r['high']),low=float(r['low']),close=float(r['close']),volume=float(r['volume']),amount=None) for r in raw]
   source='新浪分钟K线 · 不复权';more=False
   note='免费分钟接口仅提供近期窗口（请求最多1023根），不支持任意历史翻页。时间为该根结束时间。更早分钟数据需要其他历史数据服务。'
  if stamp:bars=[b for b in bars if datetime.datetime.fromisoformat(b['time']).timestamp()*1000<stamp]
 else:raise ValueError('Invalid market')
 bars=sorted({b['time']:b for b in bars}.values(),key=lambda b:b['time'])
 return dict(bars=bars,source=source,hasMore=more and bool(bars),nextBefore=int(datetime.datetime.fromisoformat(bars[0]['time']).timestamp()*1000) if bars else None,note=note)
