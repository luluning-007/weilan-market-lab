# 技术架构与验证说明

## 架构

```mermaid
flowchart TD
 UI[React / TypeScript 页面] --> API[Node.js 本地服务]
 API --> Rules[确定性规则与指标计算]
 API --> DB[(SQLite：配置、筛选记录、模拟账本)]
 API --> Python[Python 取数程序]
 Python --> Public[腾讯 / 新浪 / 东方财富 / OKX 等公开来源]
 API -. 可选且需配置 .-> LLM[独立模型服务：研究分析]
```

默认入口为`portable/`独立版；`app/`等还保留早期版本。核心行情和筛选通过接口取数及规则计算，不依赖联网搜索结果或大模型生成价格。

## 模块与依据

| 模块 | 文件 | 说明 |
| --- | --- | --- |
| 本地服务 | [server.mjs](../portable/server.mjs) | HTTP入口、SQLite及访问保护 |
| 市场与任务 | [terminal-api.mjs](../portable/terminal-api.mjs) | 行情刷新、扫描与结果接口 |
| 多源请求 | [market-race.mjs](../portable/market-race.mjs) | 采用可用来源；不是混合报价制造统一时间戳 |
| 公开数据 | [feed.py](../portable/feed.py) | 有界请求、标准化与错误处理 |
| 规则引擎 | [rules.mjs](../portable/rules.mjs) | 条件校验、匹配与未知状态 |
| 午后组合 | [afternoon.mjs](../portable/afternoon.mjs) | 规则预设、时间限制及指标计算 |
| 历史结果 | [scan-store.mjs](../portable/scan-store.mjs) | 保存结果，重启后明确中断状态 |

## AI真正承担的工作

开发阶段使用Codex协助代码实现、调试、测试和文档。运行阶段，基础行情和筛选不需要模型密钥；研究分析入口需要配置独立模型服务。研究Skills资料下载或框架展示，不等于已实现自动路由、多Agent协作或经过评测的投资代理。

## 可靠性设计

国内行情按域名直连，避免继承导致超时的系统代理；其他来源保留适配的网络方式。多源和超时处理降低单源依赖，但不能保证永不超时。缓存可供查看，不能替代新报价。前复权日线用于当前研究，不能直接声称历史无前视偏差。

## 验证方式

```sh
npm ci
npm test
npm run portable:build
# 准备Python依赖后，在仓库根目录运行
python -m unittest discover -s tests -p "test_*.py"
```

`npm run typecheck`是附加检查入口，不把提供命令表述为所有环境均已通过。联网测试另设`DATA_DIR`和端口，不能覆盖个人数据库。

2026年11月午后组合交付时曾通过86项Node测试、12项Python测试，并检查六张策略卡、范围选择、尾盘条件加载与390px布局。这是当时版本的检查记录，不是当前网络可用率或收益验证。可复核测试见[组合测试](../tests/afternoon.test.mjs)、[接口映射测试](../tests/test_afternoon_feed.py)。

## 可复现与隐私

按[首页](../README.md)启动后，行情是否取得取决于当前来源与网络。无需导入作者个人数据。数据库、密钥、虚拟环境、日志与个人账户记录不应提交到仓库；GitHub是代码与文档的展示位置，不是个人交易数据的公开备份。

## 公开源码与许可

公开可见不自动意味着授予任意商业使用或再分发权。第三方研究和设计材料保留原许可及来源，见`third-party-notices/`。不要将源码可见、网站公网部署、生产级稳定性和开源许可证混为一谈。
