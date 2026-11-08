# 尾澜 · A 股与加密研究终端

独立运行的中文行情、条件筛选、图表与模拟交易网站。React + Node.js + Python/AKShare + SQLite。基础功能无需 Codex 额度、OpenAI API 或同花顺账号；筛选使用可检查的规则，不是大模型预测收益。

## 功能

- A 股红色、加密绿色交易终端；行情列表、行业/板块筛选、热门标的。
- 可增删的 AND 条件、安全自定义公式、多周期指标，包括 MACD、KDJ、均线和量能。
- K 线拖动缩放、十字光标、历史分页、双图对照、画线与历史回放。
- 免费公开新闻、来源时间、大师与研究策略资料库。
- 自定义模拟本金、A 股和加密现货模拟账户；高级限价/止损/部分成交模型。
- 三种单标的日线回测模板、信号复盘、站内提醒、后台定时筛选。
- 数据质量、资源用量、备份导出与本地恢复。

## 本机启动

要求 Node.js 22.13+、Python 3.10+。Windows 双击 `启动尾澜.cmd`，首次运行自动准备依赖和构建。访问 http://127.0.0.1:8787/ 。

开发者手动安装：

```sh
npm ci
python -m venv .venv
# Windows
.venv/Scripts/python -m pip install -r portable/requirements.txt
# macOS / Linux 改用 .venv/bin/python
npm run portable:build
npm run portable:start
```

修改源文件后重新构建并重启。`npm run build/start` 属于保留的旧 Sites 版本；当前完整功能必须使用 `portable:*`。

## 免费云端试运行

仓库根目录 `render.yaml` 已指定 Render Free，使用 `portable/Dockerfile`，不申请付费磁盘或数据库。具体步骤见 [部署说明](docs/FREE-DEPLOY.md)。

**免费实例会休眠，文件系统不持久。云端账户、筛选记录可能在休眠重启或重新部署后丢失。此方案仅短期试用，不是永久存储。** 本机原有数据库不上传、不受影响。界面会显示此提醒。需要长期使用时先配置持久数据库/磁盘和备份。

云端使用密码保护（Basic Auth），用户名可填写 `weilan`，密码使用部署环境中的 `APP_PASSWORD`。所有通过同一密码访问的人共用同一套数据；不是多租户产品。

## 数据与恢复

- SQLite 数据库：`data/weilan.sqlite`，可由 `DATA_DIR` 指定。
- 浏览器自选、画线等 localStorage 设置不包含在服务器 JSON 备份中。
- 在“数据与备份”导出完整 JSON；恢复仅写入新的空数据库：

```sh
# 先设置 DATA_DIR 为新的空目录，然后：
node --experimental-sqlite portable/restore.mjs /absolute/path/backup.json
```

恢复支持所有新版 KV 记录，拒绝重复键和覆盖已有数据。只导入自己的可信备份。也可停止服务后完整复制 `data` 目录。GitHub 保存源码，不是个人数据库的备份位置。

## 免费数据边界

AKShare/腾讯/新浪等 A 股来源，OKX 公共行情，以及 CoinGecko 部分市值信息，均可能限流、调整或在特定网络不可达。不保证交易所级实时、不承诺永久免费或全历史覆盖。缺失行情显示待确认/错误，不用演示数值顶替。

回测仅支持三种单标的日线模板，不是任意自定义规则的全市场回测；可靠复权、退市样本、完整分钟历史仍有缺口。高级模拟撮合的费用、盘口参与率和滑点是模型假设，不是实际交易结果。系统不发送真实订单。研究资料/大师风格不代表本人授权、实时建议或实际 AI 代理已执行。

## 目录与接手

| 目录 | 用途 |
| --- | --- |
| `portable/` | 当前独立版前后端、Python 取数、Docker |
| `lib/` | 通用规则与原模拟账本 |
| `tests/` | 单元测试与隔离集成检查 |
| `research-skills/`, `design-skills/` | 第三方研究/设计资料及原始许可 |
| `docs/` | 部署、历史设计与说明 |
| `app/`, `db/`, `drizzle/` | 保留的旧云端版本，不是当前默认入口 |

先读本 README、[V5 使用说明](V5使用与接手说明.md)、[接手说明](WORKBUDDY_HANDOFF.md)。WorkBuddy、Cursor、VS Code 等可直接打开整个仓库继续修改。

## 检查

```sh
npm test
npm run typecheck
npm run portable:build
```

联网集成测试必须使用隔离的 `DATA_DIR` 和测试端口，禁止重置真实用户账户。免费接口失败不等于程序测试通过或数据真实可用。

## 权利与隐私

保留第三方项目原有 LICENSE 和 `third-party-notices/`。本仓库没有授予超出上游许可的再分发权，也没有对全部项目代码声明统一开源许可。公开发行、商业使用及行情再分发前应核对各自许可。本仓库默认私有；密钥、个人数据库、缓存、日志、虚拟环境和 node_modules 不上传。
