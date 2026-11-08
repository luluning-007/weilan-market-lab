import json, requests, time
from concurrent.futures import ThreadPoolExecutor
COINS={'bitcoin':'BTC','ethereum':'ETH','solana':'SOL','dogecoin':'DOGE'}
def fetch(url):
 r=requests.get(url,timeout=(4,7));r.raise_for_status();return r.json()
def coin(symbol):
 row={'code':symbol,'source':'OKX 公共接口','errors':[],'marketCap':None,'circulatingSupply':None}
 for kind,endpoint in [('funding','public/funding-rate'),('interest','public/open-interest'),('depth','market/books')]:
  try:
   j=fetch('https://www.okx.com/api/v5/'+endpoint+'?instId='+symbol+'-USDT-SWAP&instType=SWAP&sz=5')
   if j.get('code')!='0' or not j.get('data'):raise ValueError(j.get('msg','empty'))
   v=j['data'][0]
   def num(x):
    try:return float(x) if x is not None and x!='' else None
    except:return None
   if kind=='funding':row.update(fundingRate=num(v.get('fundingRate')),fundingTime=v.get('fundingTime'))
   if kind=='interest':row.update(openInterestUSD=num(v.get('oiUsd')),interestTime=v.get('ts'))
   if kind=='depth':
    a=num(v.get('asks',[[None]])[0][0]);b=num(v.get('bids',[[None]])[0][0]);row.update(bids=v.get('bids'),asks=v.get('asks'),depthTime=v.get('ts'),spread=a-b if a is not None and b is not None else None)
  except Exception as e:row['errors'].append(kind+': '+str(e)[:160])
 return row
if __name__=='__main__':
 with ThreadPoolExecutor(max_workers=2) as pool:rows=list(pool.map(coin,COINS.values()))
 capError=None
 try:
  caps=fetch('https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=bitcoin,ethereum,solana,dogecoin&order=market_cap_desc&per_page=4&page=1&sparkline=false')
  for cap in caps:
   if cap.get('id') in COINS:
    row=next(r for r in rows if r['code']==COINS[cap['id']]);row.update(marketCap=cap.get('market_cap'),circulatingSupply=cap.get('circulating_supply'),marketCapRank=cap.get('market_cap_rank'),capTime=cap.get('last_updated'),capSource='CoinGecko /coins/markets')
 except Exception as e:capError=str(e)[:200]
 print(json.dumps({'rows':rows,'capError':capError,'fetchedAt':time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime()),'note':'OKX 单交易所永续盘口，数量单位为合约；CoinGecko市值按明确币种ID匹配，不将成交额当市值。专业链上资金不可用。'},ensure_ascii=False,allow_nan=False))
