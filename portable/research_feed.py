"""Public news and sector feeds. Read-only, bounded requests, no auto orders."""
import json,re,datetime,html,hashlib,time
from urllib.parse import urlencode,urlparse
from email.utils import parsedate_to_datetime
import xml.etree.ElementTree as ET
from feed import fetch,num,normalize,TZ

def sectors(kind):
 if kind not in ('industry','concept'): raise ValueError('Invalid sector kind')
 url='https://vip.stock.finance.sina.com.cn/q/view/newSinaHy.php' if kind=='industry' else 'https://money.finance.sina.com.cn/q/view/newFLJK.php?param=class'
 text=fetch(url).text;raw=json.loads(text[text.index('{'):].rstrip(';\r\n '));rows=[]
 for value in raw.values():
  r=value.split(',')
  if len(r)<13:continue
  rows.append(dict(id=r[0],name=r[1],count=int(r[2]),gain=num(r[5]),amount=num(r[7]),leader=r[12],leaderCode=normalize(r[8]),kind=kind))
 if not rows:raise ValueError('Empty sectors')
 return dict(rows=rows,source='新浪行业分类' if kind=='industry' else '新浪概念分类',quoteAt=None,note='上游未提供完整行情时间；分类为新浪口径，可能与申万/同花顺不同。分数只比较当前返回的板块，不是未来收益预测。')

def members(sector):
 if not re.fullmatch(r'[A-Za-z0-9_]{1,50}',sector):raise ValueError('Invalid sector')
 base='https://vip.stock.finance.sina.com.cn/quotes_service/api/json_v2.php/Market_Center.'
 total=int(fetch(base+'getHQNodeStockCount',{'node':sector}).json())
 if not 0<=total<=10000:raise ValueError('Unexpected member count')
 rows=[]
 for page in range(1,127):
  batch=fetch(base+'getHQNodeData',{'node':sector,'page':page,'num':80,'sort':'symbol','asc':1}).json()
  if not isinstance(batch,list):raise ValueError('Incomplete members')
  rows.extend(batch)
  if len(batch)<80:break
 else:raise ValueError('Member pagination exceeded limit')
 codes=sorted(set(normalize(r['symbol']) for r in rows if re.fullmatch(r'(sh|sz|bj)\d{6}',r.get('symbol',''))))
 if len(codes)<total:raise ValueError('Incomplete member coverage')
 return dict(codes=codes,expected=len(codes),reportedTotal=total,note='已读取至分页末尾；上游总数与实际列表可能存在差异，匹配当前A股行情后再筛选。',source='新浪板块成分列表',sector=sector)

def clean(s):return html.unescape(re.sub('<[^>]*>','',s or '')).strip()

CRYPTO_FEEDS={
 'coindesk':('CoinDesk','https://www.coindesk.com/arc/outboundfeeds/rss/'),
 'cointelegraph':('Cointelegraph','https://cointelegraph.com/rss'),
 'decrypt':('Decrypt','https://decrypt.co/feed')
}
def parse_crypto_rss(xml,source,label):
 if len(xml)>2000000 or '<!ENTITY' in xml.upper() or '<!DOCTYPE' in xml.upper():raise ValueError('Unsupported RSS document')
 rows=[];seen=set()
 for item in ET.fromstring(xml).findall('.//item')[:100]:
  title=clean(item.findtext('title'));link=(item.findtext('link') or '').strip()
  if not title or urlparse(link).scheme not in ('https','http') or not urlparse(link).hostname or link in seen:continue
  seen.add(link);published=None
  try:
   date=parsedate_to_datetime(item.findtext('pubDate') or '')
   if date.tzinfo is not None:published=date.astimezone(TZ).isoformat()
  except (ValueError,TypeError,OverflowError):pass
  rows.append(dict(id=source+':'+hashlib.sha256(link.encode()).hexdigest()[:24],title=title,summary=clean(item.findtext('description'))[:200],publishedAt=published,source=label,url=link,linkType='原文',tags=['加密'],language='en',feedType='crypto'))
 return rows

def news(source):
 rows=[]
 if source in CRYPTO_FEEDS:
  label,url=CRYPTO_FEEDS[source];rows=parse_crypto_rss(fetch(url).text,source,label)
 elif source=='sina':
  data=fetch('https://zhibo.sina.com.cn/api/zhibo/feed',{'page':1,'page_size':50,'zhibo_id':152}).json()['result']['data']['feed']['list']
  for r in data:
   text=clean(r.get('rich_text')); title=text.split('】')[0]+'】' if text.startswith('【') and '】' in text else text[:95]
   rows.append(dict(id='sina:'+str(r['id']),title=title,summary=text[:200],publishedAt=r['create_time'].replace(' ','T')+'+08:00',source='新浪7×24',url='https://finance.sina.com.cn/7x24/',linkType='来源直播页'))
 elif source=='cls':
  params=dict(app='CailianpressWeb',category='',last_time=int(time.time()),os='web',refresh_type='1',rn='50',sv='8.4.6')
  params['sign']=hashlib.md5(hashlib.sha1(urlencode(params).encode()).hexdigest().encode()).hexdigest()
  data=fetch('https://www.cls.cn/v1/roll/get_roll_list',params).json()['data']['roll_data']
  for r in data:
   text=clean(r.get('content'));title=clean(r.get('title')) or text[:95]
   rows.append(dict(id='cls:'+str(r['id']),title=title,summary=text[:200],publishedAt=datetime.datetime.fromtimestamp(r['ctime'],TZ).isoformat(),source='财联社电报',url='https://www.cls.cn/detail/'+str(int(r['id'])),linkType='原文',important=r.get('level') in ('A','B')))
 else:raise ValueError('Invalid news source')
 if not rows:raise ValueError('Empty news feed')
 return dict(rows=rows,source=source,note='公开快讯摘要，不保证全部覆盖或即时推送。政策/突发标签仅为关键词线索，请核对原文。')
