# Repo Inviter

[English](README.md) · [GitHub App 配置](src/bot/README.md) · [MIT 许可证](LICENSE)

为 GitHub 私有仓库生成限时邀请链接。选择仓库、权限、有效期和人数后，将链接私下发给受邀者。对方用自己的 GitHub 账号授权后，内置机器人会发出邀请，并尝试代对方接受。

[在线版](https://repo-inviter-cloud.vercel.app/team) 向所有 GitHub 用户开放。登录后，安装 GitHub App 并授权指定仓库，即可为自己有管理权限的私仓创建链接。每个人独立查看和管理自己发出的邀请。界面默认跟随浏览器语言，支持中文和英文，可手动切换或恢复自动选择。

## 本地体验

使用 Node.js 24 和 pnpm 12。演示模式无需 GitHub 密钥或外部数据库。

```sh
git clone https://github.com/svjiyige-cloud/repo-inviter.git
cd repo-inviter
pnpm install --frozen-lockfile
pnpm dev
```

打开 [本地工作台](http://localhost:3471/team)，点击「使用演示账号体验」，生成链接后点击「预览受邀页面」。演示使用模拟账号和内存 SQLite，不会向 GitHub 发出真实邀请。重启后重置演示数据。

## 自托管

1. 按[机器人配置说明](src/bot/README.md)注册并安装专用 GitHub App，只授权需要管理的仓库。
2. 创建 Neon Postgres 数据库，参考 [.env.example](.env.example) 和[变量表](README.md#run-a-team-instance) 配置私有环境变量。运行数据库初始化和应用服务时均需加载这些变量。
3. 执行以下命令。

```sh
pnpm db:init
pnpm build
pnpm start
```

通过 HTTPS 反向代理访问，保留原始 Host 请求头。打开 `/team` 登录。首次使用建议先用测试仓库核对组织的邀请策略。

## 权限与使用边界

- 自托管默认使用团队模式。`TEAM_MEMBER_IDS` 填写可发起邀请的 GitHub 数字用户 ID，多个 ID 用英文逗号分隔。团队模式下留空时无人可发起邀请。
- 设置 `TEAM_ACCESS=public`，并将 GitHub App 设为公开，任何 GitHub 用户即可登录并授权自己的仓库。生成邀请时仍须有仓库管理权限。升级时重新运行 `pnpm db:init` 创建限流表。
- 公开模式下每个账号每分钟最多发起 30 次创建请求。撤销链接不受该限制。
- **任何持有链接的人**都能使用自己的 GitHub 账号领取剩余名额。请私下分享，生成者名单不限制受邀者。
- 组织私仓默认只读。个人私仓只支持读写。有效期只限制链接的使用时段，协作者权限不会自动到期。
- 撤销链接会阻止后续领取。移除协作者或取消已发出的 GitHub 邀请需要单独在 GitHub 操作。
- 系统先占用名额再向 GitHub 发出请求。待接受和结果未知均保留名额，重试时优先核对已有邀请。工作台展示最近核对结果，未订阅 GitHub Webhook。
- 请妥善保管邀请链接、日志、会话和备份，避免在访问日志中记录邀请路径与 OAuth 查询参数。对外提供服务前，在反向代理上设置请求频率限制。

执行 `pnpm lint`、`pnpm typecheck` 和 `pnpm test` 做本地检查。演示运行时可在另一个终端执行 `pnpm test:smoke` 验证模拟邀请全流程。

应用和机器人一同在 Node.js 服务内运行，源码按 [MIT 许可证](LICENSE) 开放。
