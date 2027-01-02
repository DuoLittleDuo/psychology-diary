# 小球心事簿 · Render 部署与数据说明

## 服务结构

一个 Node.js 24 Web Service 同时提供页面、素材与 /api 接口，连接同一地区的 Render Postgres。不要选 Static Site。数据不依赖 Web Service 的临时文件系统。

- 部署分支为 `codex/render-diary`，仓库根目录内的 `render.yaml` 定义免费 Web Service 和免费 PostgreSQL。地区为新加坡，数据库只允许内部访问。
- **免费 Postgres 自创建起 30 天后到期**，免费 Web Service 空闲后会休眠。免费方案只用于短期演示。请在到期前导出每个账号的资料，提前安排数据迁移。见 [Render 免费资源说明](https://render.com/docs/free)。
- 服务公开后，任何人都能注册，已登录用户可看到其他账号的昵称、头像与公开日记。请使用虚构材料，避免存入真实敏感数据。未提供端到端加密、找回密码和全库自动备份。

## 部署与核验

1. 在 Render 控制台选择 New → Blueprint，连接 GitHub 仓库 `DuoLittleDuo/psychology-diary`。将 Blueprint 分支选为 `codex/render-diary`，文件路径填 `render.yaml`。如果已有这套资源，直接查看现有服务，避免重复创建。
2. 预览必须显示 Web Service 与 Postgres 都采用 Free，且没有收费资源。如果免费数据库名额已用完或平台要求升级，请停止创建。也可新建同区免费 Postgres 和免费 Web Service，后者用环境变量 `DATABASE_URL` 引用数据库的 Internal Database URL，禁止把实际连接串写入仓库。
3. Web Service 在仓库根目录执行 `npm ci --omit=dev` 和 `npm start`，设置 `NODE_ENV=production` 和 `NODE_VERSION=24.18.0`。使用平台注入的 `PORT`，监听 0.0.0.0。启动自动创建缺失的表与索引。不要把本地开发命令用于生产。
4. 健康检查为 `GET /healthz`，数据库可查询时返回 HTTP 200 和 `{"ok":true}`。先访问首页确认出现登录表单，再注册测试账号，写一篇私密日记并等待“已同步”。在另一个浏览器登录同一账号检查日记，切换其他账号确认私密内容不可见。
5. 更新同一分支时，保留同一数据库。撤回代码可在 Web Service 的部署历史中选择已验证版本。回滚服务不会自动回滚数据库，涉及结构变更时需另做迁移与备份。

## 账号和同步

- 正式服务不提供本地演示账号。昵称 1 至 12 字符，密码 8 至 128 字符。密码使用独立盐与 scrypt 保存，服务端会话有效期为 14 天。退出会撤销当前会话。
- 日记、配图、好友关系、通知、草稿、专注、探险、画风和关卡进度可同步。简洁编辑器在编辑已发布内容时需手动保存。未配置模型时使用本地规则。接口密钥不纳入云端备份，启用外部模型后文字可能发送给所选服务商。
- 修改合并提交，等待“已同步”再关闭。其他设备上的新内容可通过账号菜单“读取云端版本”获取。遇到版本冲突先下载本机副本，再获取云端版本并手动补入需要保留的文字。遇到断网先保持页面打开，网络恢复后重试。
- 在账号面板选择“下载个人日记和进度”，导出 JSON。文件包含本人日记、相关互动、图片与个人设置，需妥善保管。它不包含密码、账号表、好友关系和全库通知，当前没有自动导入入口。离线演示和云端数据互相独立。
- PUT 请求最大 10 MiB。图片作为数据串随日记保存，浏览器临时缓冲容量可能更早耗尽。公开列表未分页，建议小范围使用。大量图片或多人持续写作前，应补充对象存储、分页与增量同步。

## 开发与排查

本地 `npm run dev` 在未设置 DATABASE_URL 时使用 `.data/dev-postgres` 下的 PGlite。复制 `.env.example` 为 `.env` 后可以指定自有开发库。切勿用生产库运行开发脚本。`npm test` 使用隔离的临时数据库，不读取线上账号。

| 路径 | 用途 |
| --- | --- |
| POST /api/register、/api/login | 建立会话并返回当前账号可见的数据 |
| GET /api/session、/api/state | 获取会话或最新的可见记录 |
| PUT /api/state | 发送 revision、db、extras，在事务内校验身份、版本、可见性与互动权限 |
| POST /api/logout | 撤销当前会话并清除 Cookie |

401 需重新登录，403 表示权限或来源不符合要求，409 表示版本冲突或重名，413 表示数据过大。健康检查失败时先查看数据库状态、内部连接地址和服务日志，避免在日志或聊天中粘贴密码与数据库地址。

官方参考包括 [Web Service](https://render.com/docs/web-services)、[Blueprint 规范](https://render.com/docs/blueprint-spec) 和 [Postgres 连接方式](https://render.com/docs/postgresql-creating-connecting)。
