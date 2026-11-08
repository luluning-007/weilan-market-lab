# 尾澜 · A股尾盘研究台

## V2 独立版（现在优先使用）

AKShare + Node.js + SQLite，无需Codex账号、额度或OpenAI API。双击「启动尾澜.cmd」，访问 http://127.0.0.1:8787 。完整说明见 README-独立版.md；其他AI接手见 WORKBUDDY_HANDOFF.md。支持真实行情初筛、模拟资金、买卖、T+1、手续费、复盘与数据备份。

以下内容是保留的原云端/iFinD版本说明；该版本和独立版共用界面，但运行环境、数据源与数据库不同。

React + Vinext 前端、Cloudflare Worker 后端、Cloudflare D1 数据库。通过同花顺 iFinD 官方 HTTP API 获取行情，不通过网页搜索获取报价。

## 当前交付
- 中文响应式工作台，八条可调规则，真实/演示明确区分。
- 结果搜索、状态/行业/自选过滤，分时与均价图，八条判定依据，CSV导出。
- 登录保护、用户数据隔离；规则、自选、筛选记录与每只股票证据持久化。
- 服务端token鉴权、官方行情探测、股票池/快照/历史日线/分钟数据接入路径。
- 未配置凭据或未完成字段验证时，真实扫描拒绝执行；没有伪装的实时行情。

**当前真实同花顺账号尚未申请，不能宣称实盘接通。** 下一步按 `docs/IFIND-SETUP.md` 完成账号和交易时段联调。仅私有测试站点。对外展示数据前确认授权。

## 本地运行
Node.js >=22.13；Git；Windows/macOS/Linux。

```sh
npm run install:ci
npm run build
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_ordinary_leo.sql
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0001_remarkable_ben_urich.sql
npm run dev
```

迁移仅对全新本地数据库运行一次。浏览器访问终端显示地址，点击登录进入本地测试身份。模拟身份仅在本地开发启用，生产由托管平台登录保护。

## 验证
```sh
npm test
npm run typecheck
# 本地开发服务器运行、无真实凭据时：
node tests/integration.mjs
```

## 结构
- `app/dashboard.tsx`, `app/globals.css`：界面和响应式样式
- `app/api/`：设置、筛选、历史、自选、连接诊断
- `lib/engine.ts`：八条规则与时序判断
- `lib/ifind.ts`：官方API适配器，凭据只在服务端
- `lib/demo.ts`：明确标注的18只虚构样本
- `db/schema.ts`, `drizzle/`：5张数据库表和迁移
- `docs/design.md`：功能边界与规则定义
- `docs/IFIND-SETUP.md`：真实接入验收流程和已知限制

第6条默认排序偏好，可改成硬条件。第5–8条的量化定义属于工程默认，尚未进行收益验证。缺失、陈旧或不完整数据进入待确认，不会默认为符合。

## 部署与运维
`.openai/hosting.json` 绑定现有 Sites 项目及D1。使用 Sites 发布流程，构建产物为 `dist/server/index.js`；生产环境自动应用数据库迁移。不要将本地`.wrangler`、`.env`、数据库文件或密钥加入源代码。

凭据配置：`IFIND_REFRESH_TOKEN` 或 `IFIND_ACCESS_TOKEN`，以及账号核实后的 `IFIND_PROFILE_JSON`。配置变化须重新部署。凭据不在页面收集、不写数据库、不打日志。

线上访问默认只有所有者。多用户数据已按用户ID隔离，但共享行情源的额度、授权与并发需要在开放前验收。当前手动扫描；没有定时后台任务。真实深度分析超过80只会报错而非截断。历史记录保存最近查询入口50次，数据库保留原记录。

后续扩展：固定出口行情网关、批处理队列、交易日历与自动扫描、策略版本比较和回测。不是自动交易系统，不含下单接口。
