# 同花顺接入与真实行情验收

当前没有用户iFinD账号，真实联调未完成。已实现服务端换取token、探测行情、全池分批快照和候选日线/分钟取数。网站不会用虚构样本替代真实结果。

## 官方入口
- https://quantapi.51ifind.com/gwstatic/static/ds_web/quantapi-web/
- https://quantapi.10jqka.com.cn/gwstatic/static/ds_web/super-command-web/index.html
- https://quantapi.51ifind.com/gwstatic/static/ds_web/quantapi-web/help-center/manual.html
- https://quantapi.51ifind.com/gwstatic/static/ds_web/quantapi-web/help-center/faq.html

## 必要配置
1. 申请账号，确认实时行情、当日分钟、历史日线、数据池的权限；不要把免费额度当作免费账号资格。
2. 在托管环境安全配置 IFIND_REFRESH_TOKEN 或 IFIND_ACCESS_TOKEN，并重新部署。密钥不经浏览器、不进入数据库、不提交Git。
3. 使用连接页“测试接口连接”验证600000.SH报价。网络请求耗时不是市场数据延迟。
4. 在超级命令生成全A股/主板数据池命令，核实代码、名称、行业列和当日主板数量。HTTP官方示例中的报表ID不一致，不能照抄猜测。
5. 校准以下 IFIND_PROFILE_JSON 结构后才设 verified=true：

```json
{
  "verified": false,
  "mainboardOnly": false,
  "universe": { "path": "data_pool", "body": {} },
  "codeField": "由官方超级命令确认",
  "nameField": "由官方超级命令确认",
  "sectorField": "由官方超级命令确认",
  "quoteFields": {
    "ratio": "待确认", "turnover": "待确认", "cap": "待确认",
    "capMultiplier": 0.00000001,
    "st": "待确认", "suspended": "待确认"
  },
  "minute": { "volumeMultiplier": 1, "amountMultiplier": 1, "endLabeled": false, "includesAuction": false },
  "daily": { "volumeMultiplier": 1, "amountMultiplier": 1 },
  "benchmark": "000300.SH", "expectedCount": 0
}
```

上述单位转换仅展示结构，不是经过核实的账户口径。必须确认流通市值是元/万元/亿元，成交量是股/手；数据池必须按官方主板清单核对，代码前缀仅做二次过滤。expectedCount需维护；变化时系统阻止扫描而非悄悄缩小范围。

## 验收
- 日期为交易日，服务器北京时间14:20–14:55取数；真实接口跨地区可能不可达。
- 股票池覆盖完整，无重复。量比、流通市值、换手率与终端抽样比对。
- 分钟必须按结束时刻标记，第一根09:31，包含集合竞价成交，午休不算缺口。若供应商时标不同，先调整适配器，不要盲设true。
- 日线复权单位一致，历史日线不包含当日未完成K线。
- quoteAt时间格式、端到端行情年龄、当前分钟闭合检查。
- 同一token存在IP数量限制；Cloudflare出口不固定。如触发限制，应改为固定出口数据网关或将行情服务部署在固定IP服务器；不能通过轮换token绕开限制。
- 第一版每次最多深入分析80只初筛候选，超限会明确报错；没有静默取前80只。频繁全量扫描应升级队列、分批任务与供应商配额控制。
- 第一版手动扫描，不承诺关闭网页后仍会自动运行。
- 面向公众展示同花顺数据需额外核实商业/再分发授权；当前保持私有。

## 待账号开通后处理
凭据配置、官方字段和响应样本核实、分钟时间归一化、主板池维护、实际交易时段延迟/额度验收。未完成这些事项前不得宣称接通实盘或全市场可用。
