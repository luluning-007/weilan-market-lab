"""AKShare gateway. No search engine, no credential, no fabricated live values."""
import sys, json, math, contextlib, io, datetime, concurrent.futures
from zoneinfo import ZoneInfo
import akshare as ak
TZ=ZoneInfo('Asia/Shanghai')
def number(v):
    try:
        x=float(v)
        return x if math.isfinite(x) else None
    except (ValueError,TypeError): return None
def stamp(v): return str(v).replace(' ', 'T')[:19]+'+08:00'
def minutes(code):
    # Sina minute bars are end-labelled; volume is shares, amount is not supplied.
    # Eastmoney 1m provides amount/volume; missing fields remain missing, not estimated.
    df=ak.stock_zh_a_hist_min_em(symbol=code[:6],period='1',adjust='')
    bars=[]
    for r in df.to_dict('records'):
        vals=[number(r.get(k)) for k in ['开盘','最高','最低','收盘','成交量','成交额']]
        if any(x is None for x in vals): continue
        bars.append(dict(time=stamp(r['时间']),open=vals[0],high=vals[1],low=vals[2],close=vals[3],volume=vals[4]*100,amount=vals[5]))
    return bars
def daily(code):
    start=(datetime.datetime.now(TZ)-datetime.timedelta(days=190)).strftime('%Y%m%d')
    df=ak.stock_zh_a_hist(symbol=code[:6],period='daily',start_date=start,adjust='qfq')
    return [dict(time=str(r['日期'])[:10]+'T15:00:00+08:00',open=number(r['开盘']),high=number(r['最高']),low=number(r['最低']),close=number(r['收盘']),volume=(number(r['成交量']) or 0)*100,amount=number(r['成交额'])) for r in df.to_dict('records')]
def quotes(codes):
    now=datetime.datetime.now(TZ);date=now.date().isoformat();clock=now.strftime('%H:%M');calendar=ak.tool_trade_date_hist_sina()
    dates={str(x)[:10] for x in calendar['trade_date']};opened=date in dates and ('09:31'<=clock<'11:30' or '13:01'<=clock<'14:57')
    out={}
    for code in codes:
        if len(code)!=9 or code[6:] not in ('.SH','.SZ'): continue
        bars=minutes(code)
        if not bars: continue
        b=bars[-1]
        # Restrict simulation to established non-ST mainboard securities, verify current state separately.
        info=ak.stock_bid_ask_em(symbol=code[:6]);kv=dict(zip(info.iloc[:,0],info.iloc[:,1]));p=number(kv.get('最新'));gain=number(kv.get('涨幅'))
        profile=ak.stock_individual_info_em(symbol=code[:6]);pv=dict(zip(profile.iloc[:,0],profile.iloc[:,1]));name=str(pv.get('股票简称',''));listed=str(pv.get('上市时间',''))[:8]
        old=False
        try: old=(now.date()-datetime.datetime.strptime(listed,'%Y%m%d').date()).days>30
        except ValueError: pass
        tradable=old and bool(name) and 'ST' not in name.upper() and '退' not in name and code[:2] in ('60','00') and gain is not None and abs(gain)<9.5 and number(kv.get('总手')) not in (None,0)
        out[code]=dict(code=code,name=name,price=b['close'],time=b['time'],tradeDate=date,open=opened,tradable=tradable,source='AKShare/东方财富 · 最近完整分钟收盘价模拟')
    return out
def scan(config,skip_enrichment=False):
    now=datetime.datetime.now(TZ); stocks=[];errors=[]
    # Tencent full-market route works without Eastmoney push2 pagination quotas.
    frame=ak.stock_zh_a_spot_tx()
    if frame.empty: raise RuntimeError('上游返回空行情，未完成扫描')
    bench=None
    try:
        idx=ak.stock_zh_index_spot_sina(); row=idx[idx['代码']=='sh000300']; bench=number(row.iloc[0]['涨跌幅']) if not row.empty else None
    except Exception: errors.append('沪深300获取失败')
    for r in frame.to_dict('records'):
        code=str(r['code'])[2:]
        if not code.startswith(('60','00')): continue
        name=str(r['name']); price=number(r['zxj']); cap=number(r.get('ltsz'))
        stocks.append(dict(code=code+('.SH' if code.startswith('60') else '.SZ'),name=name,sector='未提供行业',mainboard=True,st='ST' in name.upper(),suspended=None,price=price,gain=number(r['zdf']),ratio=number(r['lb']),turnover=number(r['hsl']),cap=cap,quoteAt='',daily=[],minutes=[],benchmarkGain=bench))
    if not stocks: raise RuntimeError('没有取得主板证券，拒绝空覆盖扫描')
    def enrich(s):
        try:
            s['minutes']=minutes(s['code']);s['daily']=daily(s['code'])
            today=[b for b in s['minutes'] if b['time'][:10]==now.date().isoformat() and b['time']<=now.isoformat()]
            if today:
                # Snapshot has no exchange timestamp: do not attach a minute timestamp to it.
                # Leave quoteAt unknown, so the engine reports pending rather than confirmed.
                s['quoteAt']=''
                # A recent nonzero-volume bar proves trading activity for this timestamp.
                s['suspended']=False if today[-1]['volume']>0 else None
        except Exception as e: errors.append(s['code']+': '+type(e).__name__)
    candidates=[s for s in stocks if all(s[k] is not None and lo<=s[k]<=hi for k,lo,hi in [('gain',config['minGain'],config['maxGain']),('ratio',config['minRatio'],float('inf')),('turnover',config['minTurnover'],config['maxTurnover']),('cap',config['minCap'],config['maxCap'])])]
    if skip_enrichment:
        errors.append('东方财富分钟/日线处于本地请求冷却，暂不请求；仅提供数值初筛')
    else:
        with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool: list(pool.map(enrich,candidates))
    return dict(stocks=candidates,asOf=datetime.datetime.now(TZ).isoformat(),coverage=f'AKShare/腾讯快照+东方财富分钟：扫描主板{len(stocks)}只，前四项数值初筛{len(candidates)}只（列表仅展示初筛候选）；形态请求失败{len(errors)}项。快照无逐股行情时间，时效待确认，不判定为严格通过；未确认交易所全量覆盖。',errors=errors)
def probe():
    checks=[]
    try:
        frame=ak.stock_zh_a_spot_tx()
        if frame.empty or not {'code','zxj','zdf','lb','hsl','ltsz'}.issubset(frame.columns): raise ValueError('Incomplete snapshot')
        checks.append(dict(name='腾讯全市场快照',ok=True,detail=f'取得{len(frame)}条记录；无逐股行情时间，仅用于数值初筛'))
    except Exception as e: checks.append(dict(name='腾讯全市场快照',ok=False,detail=type(e).__name__+'；目前不能完成全市场初筛'))
    eastmoney_limited=False
    try:
        bars=minutes('600000.SH')
        if not bars: raise ValueError('Empty minutes')
        checks.append(dict(name='东方财富分钟线',ok=True,detail=f'取得{len(bars)}条；最新行情时间 {bars[-1]["time"]}'))
    except Exception as e:
        eastmoney_limited=type(e).__name__=='Push2RateLimitError'
        checks.append(dict(name='东方财富分钟线',ok=False,detail=('上游限流/断开连接；不继续重试' if eastmoney_limited else type(e).__name__)+'；第7、8条与真实行情模拟当前无法确认'))
    if eastmoney_limited:
        checks.append(dict(name='东方财富日线',ok=False,detail='同源限流，跳过请求以免加重限制'))
    else:
        try:
            bars=daily('600000.SH')
            if not bars: raise ValueError('Empty daily')
            checks.append(dict(name='东方财富日线',ok=True,detail=f'取得{len(bars)}条；最新日期 {bars[-1]["time"][:10]}'))
        except Exception as e:
            eastmoney_limited=type(e).__name__=='Push2RateLimitError'
            checks.append(dict(name='东方财富日线',ok=False,detail=type(e).__name__+'；均线/放量形态数据不可用'))
    good=sum(x['ok'] for x in checks)
    return dict(status='available' if good==len(checks) else 'partial' if good else 'unavailable',eastmoneyLimited=eastmoney_limited,checks=checks,message=f'{good}/{len(checks)}项数据检测通过。'+('部分数据不可用，不能视为完整实时接通。' if good<len(checks) else '仅确认本次请求可达，不代表盘中延迟或全部交易依赖已验收。'),version=ak.__version__)
def main():
    body=json.load(sys.stdin)
    # Libraries may print progress; never contaminate JSON protocol.
    with contextlib.redirect_stdout(io.StringIO()):
        action=body.get('action')
        if action=='scan': result=scan(body['config'],body.get('skipEnrichment',False))
        elif action=='quotes': result=quotes(body['codes'])
        elif action=='probe':
            result=probe()
        else: raise RuntimeError('无效操作')
    print(json.dumps(result,ensure_ascii=False,allow_nan=False))
if __name__=='__main__':
    try: main()
    except Exception as e:
        print(json.dumps({'error':'AKShare上游请求失败：'+type(e).__name__+'。请检查网络或上游服务；未使用演示值替代。'},ensure_ascii=False));sys.exit(1)
