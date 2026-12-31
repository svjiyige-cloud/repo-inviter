# GitHub App bot

[Back to Repo Inviter](../../README.md) · [中文说明](../../README.zh-CN.md)

The bot is included in the server. Each self-hosted instance uses its own GitHub App and installation credentials.

## Register your app

1. Open [GitHub App settings](https://github.com/settings/apps/new). Choose a unique name and use the HTTPS origin of the team instance for the homepage.
2. Set the user authorization callback to `https://invites.example.com/team/auth` and the setup URL to `https://invites.example.com/team`. Replace the example origin in both fields. Keep OAuth during installation disabled. The app starts its own authorization flow.
3. Disable webhooks. Set repository **Administration** to **Read and write** and **Metadata** to **Read-only**. No source content permission is required.
4. Choose who can install the app. Keep installation limited to your own account when possible. If other accounts must install it, review the app’s visibility and who can approve installations.
5. Generate the client secret and a private key. Configure the server using the [environment variable table](../../README.md#run-a-team-instance). Never commit credentials. Install your app on selected repositories.
6. For a public service, make the GitHub App public and set `TEAM_ACCESS=public`. For team mode, list the numeric sender IDs in `TEAM_MEMBER_IDS`. Sign in and verify that the picker contains only private repositories you administer.

## 注册与安装

1. 在 [GitHub App 设置](https://github.com/settings/apps/new)创建专用应用，首页填写团队实例的 HTTPS 地址。
2. 授权回调地址填 `<TEAM_ORIGIN>/team/auth`，安装后跳转地址填 `<TEAM_ORIGIN>/team`。关闭安装时自动请求用户授权，由工作台发起授权。
3. 关闭 Webhook。仓库权限仅需 Administration 读写和 Metadata 只读。按需限制安装范围。
4. 生成客户端密钥和应用私钥，按[配置表](../../README.md#run-a-team-instance)设置服务器环境变量。只在所选仓库安装应用，切勿提交密钥。
5. 公开服务需将 GitHub App 设为公开并设置 `TEAM_ACCESS=public`。团队模式则在 `TEAM_MEMBER_IDS` 中填入发起人的 GitHub 数字用户 ID。登录后确认只能选择自己有管理权限的私仓。

## Source map

- [OAuth](oauth.ts) obtains the signed-in GitHub identity. The [callback route](../app/team/auth/route.ts) validates the short-lived browser state and separates senders from guests.
- [Invitations](invitations.ts) filters user installations, scopes installation tokens to one repository, checks the sender’s admin permission and verifies the invitee before attempting acceptance.
- [Claim handling](../lib/team/claim.ts) reserves capacity and reconciles retries. [Tests](../../scripts/team.test.ts) cover competing claims and mocked GitHub responses.

See GitHub’s documentation for [installation access](https://docs.github.com/en/rest/apps/installations) and [repository collaborators](https://docs.github.com/en/rest/collaborators/collaborators).
