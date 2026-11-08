# V3.1 指标库更新（2026-11-08）

当前版本已增加31类指标 × 5周期，共155个选项。优先阅读 [指标库说明.md](指标库说明.md)。新增统一ta计算、多周期依赖调度、闭合K线校验、可搜索指标库、30分钟图表和KDJ/六均线叠加图。现有用户规则不被自动修改。

# V3 当前交接状态（2026-11-08）

当前默认独立入口为 portable/terminal.tsx，替代 portable/main.tsx 中旧 Dashboard。原 Dashboard 从左下角进入，原账户数据库保留。请先阅读 V3使用说明.md，旧文档下方的 V2/故障备注只代表历史。

新增核心：portable/feed.py（腾讯全量分页 + 新浪备用、逐股/五档、腾讯日K、新浪分钟、OKX现货/图表/盘口）；portable/terminal-api.mjs（异步缓存、进度筛选、存储）；portable/rules.mjs 和 formula.mjs（指标、AND规则、安全算术解析，不使用 eval）；portable/crypto-paper.mjs（分数现货T+0）；portable/chart.tsx（真实SVG蜡烛与指标）；portable/terminal.css（红/绿主题与响应式）。共用 lib/paper.ts 已允许自定义资金。旧端点仍用于原工作台；真实A股模拟报价已转入新 feed.py paperquote 路径。

运行 npm run typecheck、npm test、npm run portable:build。隔离测试端口8788、DATA_DIR指向独立QA目录后运行 node tests/terminal-integration.mjs（会联网并重置QA模拟账户，禁止对8787运行）和 node tests/portable-integration.mjs。不要操作用户数据库做测试。真实外部服务可能不可达，集成失败需明确报告，不能替换成假行情来通过。

新数据 KV：market-cache:a/crypto；custom-rules:a/crypto；custom-scan:<uuid>；crypto-paper。旧 paper:demo/live 与 scan:<uuid> 不迁移、不删除。备份导出包含这些键；新自选存在浏览器 localStorage terminal-watch，需单独导出。历史扫描按保存快照解释；正在运行的任务重启会中断。

不要声称免费来源永久稳定、逐笔实时或全球全量。腾讯列表只有抓取时间，不能补造 quoteAt。K线/盘口是独立请求；A股日线不复权；加密报价币混合需过滤。动态筛选标签是“数值匹配”。指标缺失保持 null。完整分钟时间线与回踩顺序继续复用原 engine。公有源缓存节流为A股120秒、加密15秒，页面5秒检查；只在网页启用自动更新时持续触发。

完整运行包无需 Codex；Node22.13+ 与 Python依赖由启动脚本管理。此轮只更新本机独立版，没有发布到旧 Sites 托管域名。若后续部署公网，必须保留登录、来源校验、Host校验和HTTPS要求，不能无认证暴露交易记录。禁止把模拟订单连到真实交易所账户。

---
# 尾澜：给 WorkBuddy / 其他 AI 的接手说明

请先阅读本文件和 README-独立版.md，再修改代码。用户要求：A股尾盘八条件筛选、AKShare实际取数、模拟交易、尽量脱离Codex。不要重建一个只有界面的新网站。

## 直接启动

Windows 双击根目录「启动尾澜.cmd」。Node >=22.13，Python >=3.10；首次缺失Python依赖会安装到本目录.venv。已带编译前端与核心文件，无需Codex、ChatGPT登录、OpenAI API或AI额度。访问 http://127.0.0.1:8787 。

开发：npm ci；npm run portable:build；npm run portable:start。源码改动后必须重新运行 portable:build 并重启服务。主入口不是默认 npm run dev（默认是原Cloudflare托管版本）。

## 代码地图

- app/dashboard.tsx、app/paper-panel.tsx、app/globals.css：两个版本共用的界面。
- lib/engine.ts：八条规则；lib/validation.ts：规则校验；lib/paper.ts：独立纯函数模拟账本。
- portable/server.mjs：Node内置HTTP与SQLite独立后端；只监听127.0.0.1；默认单人模式。
- portable/market.py：Python AKShare取数。腾讯全市场快照→前四条粗筛→候选的东方财富分钟与日线→同一规则引擎。沪深300使用新浪。
- portable/main.tsx、vite.config.mjs、build.mjs：独立前端打包及核心模块编译。
- data/weilan.sqlite：独立版用户数据。不可提交、上传、覆盖！停止服务后备份整个data目录。
- app/api、db、drizzle、worker、.openai：原Sites/Cloudflare版本，独立版运行不调用这些路由、不使用ChatGPT鉴权。
- docs/IFIND-SETUP.md、lib/ifind.ts：旧的可选iFinD适配器，本次默认不使用。

## 原始策略

沪深主板14:30前后涨幅3–5%，量比>=1，换手5–10%，流通市值50–200亿元，温和放量，均线向上且上方压力小，站稳分时均价且强于大盘，窗口新高→回踩→站稳。第6条默认排序偏好，其余硬条件。第5–8条数值定义是工程默认，不是用户已验证的盈利模型。

## 已知事实与不能隐瞒的限制

2026-11-08修复：连接诊断分别检查腾讯快照、东方财富分钟、日线，失败不能显示绿色完整可用。portable/probe-cache.mjs将成功/失败检测缓存10分钟，并合并并发检测；扫描间隔至少60秒。检测到东方财富限流时跳过同源日线及冷却期内扫描的分钟/日线补齐，仅数值初筛，不代表限制已解除。不能绕过限流或承诺恢复时间。刷新页面从connection.health恢复检查结果。诊断没有覆盖全部交易依赖，仍需交易时段验收。

1. 2026-11-07实测AKShare1.20.35：腾讯全市场接口返回5579条证券、主板3195条、默认前四条粗筛3个候选，3个候选分钟/日线补齐成功。不是交易所全量覆盖证明。
2. 东方财富 stock_zh_a_spot_em 实测触发Push2RateLimitError，所以改用 stock_zh_a_spot_tx。不要无限重试或绕过限流。
3. 腾讯快照无逐股行情时间；quoteAt故意留空，严格引擎显示待确认，绝不能用抓取时间或另一分钟记录伪造快照时间。列表是前四条件粗筛候选，不是八项全部通过的推荐。后续可增加有可验证时间戳的渠道来解决。
4. 周六实测分钟数据最新为11月6日15:00。尚未完成交易时段延迟验收。真实行情模拟在休市拒绝成交。
5. 模拟账本：100股整数倍、T+1、现金检查、服务端取价、120秒过期拒绝、默认佣金万三最低5元/双边过户费十万分之一/卖出印花税万五/滑点5bp。均是模型假设；不模拟成交队列、部分成交、分红送转、融资、集合竞价。ST/新股/临近涨跌停保守拒绝。
6. 虚构练习可推进下一虚构交易日，生成价格仅演示买卖和复盘；不得把它当作回测收益或AI胜率。
7. 当前筛选与解释是确定性规则，不调用LLM，不得标为AI收益预测。
8. 原云端网站可做虚构模拟，不能运行Python AKShare；本地版才是完整AKShare运行入口。不得宣称云端已接通AKShare。

## 验证

npm test（23项规则/账本测试）；npm run typecheck；npm run portable:build。
用独立测试库启动 PORT=8788 DATA_DIR=<临时目录> 后：node tests/portable-integration.mjs。
Python实际取数：向 portable/market.py 的标准输入传JSON，例如 {"action":"probe"}；扫描需要完整config，参考lib/engine.ts。不把测试交易写入用户真实行情模拟账户。

## 脱离原平台部署

可在自有电脑运行，或使用 portable/Dockerfile 部署到可运行Python+Node的服务器。外网部署必须配置 APP_PASSWORD（>=16位）、PUBLIC_HOST、PUBLIC_ORIGIN、HTTPS反向代理、持久化/data。当前仅单人账户隔离；若服务多人，先实现独立用户认证、每用户数据库隔离、数据授权和运维。没有云主机账号，因此尚未部署到外部服务器；不要编造域名或公网链接。

## 用户数据与接续原则

保留用户持仓、交易、筛选、自选和配置。数据连接页可导出完整JSON备份；portable/restore.mjs可导入到新空库；账户单独导出是复盘资料，不是完整备份。原云端账户和独立版数据库互相独立。
没有任何密码、令牌、用户数据库、node_modules、.venv应进入分发包。修改源码后重新构建；源码包含原托管代码方便迁移，不依赖原Sites仓库访问权限。



## V4 新增（2026-11-08）
详见 V4使用说明.md。独立的大师与策略库、行业/概念范围筛选、双源财经快讯、深色终端均在 portable 下实现。139个本地技能的来源与固定版本在 research-skills/manifest.json。不要把下载技能误称为已接通AI；没有 RESEARCH_API_KEY/MODEL 时只能阅读导出，模型报告不可伪造。原交易/规则数据保留。部署使用 portable:build，再更新独立版代码并重启本地Node服务。

## V4.2 交互图表
详见 交互图表说明.md。使用本地打包的 lightweight-charts 5.2.0；更新依赖后需重新 portable:build。新增图表专用历史分页接口，不改变筛选器的K线数据窗口。A股分钟窗口有限，切勿宣称全部历史。部署包含 third-party-notices 中的许可证。

## V4.3（2026-11-08）
见《V4.3使用与接手说明.md》。新增筛选恢复/历史、主流与活跃榜、加密人工主题、现货策略预设、4H/EMA。个人数据库仍不打包。所有排序和策略都带数据口径；不可将主流名单称作实时市值榜。

## V5 免费研究版
详见《V5使用与接手说明.md》。增加资源限制/质量检查、单标的日线回测与信号日志、独立高级模拟委托、定时筛选、市场广度与相对强度、四币衍生品与市值、事件证据、双图/画线/回放。所有限制在文档和界面明确，不能宣称与专业交易平台等价。新库键见文档，原个人数据保留。
