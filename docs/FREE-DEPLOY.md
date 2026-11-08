# 免费云端试运行与源码同步

## 当前方案

Render Free Docker Web Service；Node + Python 与现有独立程序一致。`render.yaml` 明确 `plan: free`，无付费资源。自动部署关闭，避免每次提交意外清空临时记录。

1. 登录 https://dashboard.render.com/ 。若首次使用，账号注册与服务条款由账户主人完成。
2. New → Blueprint，连接自己的 GitHub，只授权 `weilan-market-lab` 仓库即可。
3. 选择 `main` 和根目录 `render.yaml`。确认服务是 **Free / $0**。如显示收费或要求付款，不继续。
4. 部署生成随机 `APP_PASSWORD`；在 Environment 中由账户主人查看，用于网页登录。不要提交到 GitHub 或发进聊天。
5. 等待部署 Live，打开控制台返回的 `https://…onrender.com`。用户名任意非空，例如 `weilan`；密码用上一步的值。
6. 验证首页、行情时间/来源、一次小范围筛选、模拟账户创建与完整备份导出。云端地区网络与本机不同，必须实际验证取数，不能只看到首页就认定完成。

`RENDER_EXTERNAL_HOSTNAME` 自动用于 Host/Origin 校验，健康检查 `/healthz` 仅返回 ok，不泄露业务数据。其余网页/API 要求密码。`FEED_CONCURRENCY=1` 降低主要取数通道的并发，其他模块仍可能启动独立取数进程，不能承诺总内存低于免费机器配额。

## 明确限制

官方文档：https://render.com/docs/free 。免费服务闲置会休眠；首次访问有冷启动；文件不持久；额度/区域/服务政策可能变化。未配置外部永久数据库。请只放短期可丢弃试验数据，及时导出 JSON。长期使用前必须改持久数据库，不能假称 GitHub 会保存运行时账户。不要开启大量无人值守全市场技术筛选。

GitHub Pages 无法运行当前 Node/Python 后端。现有 Cloudflare Sites 旧版也不是完整 portable 程序，不应把旧站当成这次新版上线。

## 下一步优先优化

1. 持久数据库与自动备份/恢复演练（需独立云数据账号）。
2. 统一所有 Python 子进程的并发控制，云端内存压测。
3. 多用户登录与数据隔离，再开放给多人。
4. 扫描漏斗：每条规则通过、排除、缺数据数量及行情时效。
5. 回测复权、退市样本、交易成本、滚动验证与防过拟合。
6. 手机端任务状态与错误恢复，避免用户分不清休眠、断网和限流。

## 后续源码同步

仓库只保存源码、说明、测试和第三方许可。运行数据留在本地或未来专用数据库。上传前检查 `git status`，不得提交 .env、data、密钥、个人备份。直接从 GitHub 克隆后使用 README 的 portable 启动方式。
