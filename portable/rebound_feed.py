"""Optional public evidence for the rebound bundle. Missing sources remain unknown."""
import datetime
from feed import TZ, num

def flags():
 import akshare as ak
 day=datetime.datetime.now(TZ).date()
 frame=ak.stock_tfp_em(date=day.strftime('%Y%m%d'))
 if '代码' not in frame.columns: raise ValueError('Suspension list schema unavailable')
 return dict(day=day.isoformat(),codes=[str(x).zfill(6) for x in frame['代码']],source='AKShare / 东方财富当日停复牌表（保守排除所有列入记录）')

def evidence(code):
 import akshare as ak
 result=dict(bars=[],listed=None,errors=[],source='AKShare / 东方财富日线真实成交额与上市资料；不复权')
 end=datetime.datetime.now(TZ).date();start=end-datetime.timedelta(days=240)
 try:
  df=ak.stock_zh_a_hist(symbol=code[:6],period='daily',start_date=start.strftime('%Y%m%d'),end_date=end.strftime('%Y%m%d'),adjust='')
  result['bars']=[dict(time=str(r['日期'])[:10]+'T15:00:00+08:00',close=num(r['收盘']),amount=num(r['成交额']),open=num(r['开盘']),high=num(r['最高']),low=num(r['最低']),volume=num(r['成交量'])) for r in df.to_dict('records')]
 except Exception as e: result['errors'].append('真实成交额日线：'+type(e).__name__)
 try:
  df=ak.stock_individual_info_em(symbol=code[:6]);v=dict(zip(df.iloc[:,0],df.iloc[:,1]));result['listed']=str(v.get('上市时间','')).split('.')[0]
 except Exception as e: result['errors'].append('上市日期：'+type(e).__name__)
 return result
