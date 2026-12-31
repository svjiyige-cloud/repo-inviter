# Repo Inviter

[中文说明](README.zh-CN.md) · [GitHub App setup](src/bot/README.md) · [MIT](LICENSE)

Create short-lived invite links for private GitHub repositories. Choose the repository, access level, expiry and number of guests. Each guest opens the link and signs in with their own GitHub account. The included GitHub App bot sends the invitation and attempts to accept it with the guest’s authorization.

The [hosted service](https://repo-inviter-cloud.vercel.app/team) is open to anyone with a GitHub account. Sign in, install the GitHub App on selected repositories and choose a private repository you administer. Each person sees their own invites and activity. The interface supports English and Chinese, follows the browser’s language by default, and remembers a manual selection.

## Try it locally

Use Node.js 24 and pnpm 12. No GitHub credentials or database are needed for the demo.

```sh
git clone https://github.com/svjiyige-cloud/repo-inviter.git
cd repo-inviter
pnpm install --frozen-lockfile
pnpm dev
```

Open [localhost:3471/team](http://localhost:3471/team), choose **Try the demo**, then create a link and open **Preview guest page**. The demo runs on localhost with simulated accounts and in-memory SQLite. Restarting it clears the sample data.

## Run a team instance

1. Register and install a dedicated [GitHub App](src/bot/README.md) with access to selected repositories.
2. Create a Neon Postgres database. Copy [.env.example](.env.example) to a private environment file and fill in all values. Load them into the environment of both the database command and the application.
3. Run the following commands from the project root.

```sh
pnpm db:init
pnpm build
pnpm start
```

Serve the application over HTTPS behind a proxy that preserves the original Host header. Open `/team` and sign in. Choose the sender policy below. Re-run `pnpm db:init` when upgrading to add the rate limit table. Use a test repository to check your organization’s invitation policies before sharing real links.

| Variable | Value |
| --- | --- |
| `TEAM_ORIGIN` | Public HTTPS origin without a path |
| `TEAM_APP_ID`, `TEAM_APP_SLUG` | GitHub App ID and the slug from its installation URL |
| `TEAM_CLIENT_ID`, `TEAM_CLIENT_SECRET` | GitHub App user authorization credentials |
| `TEAM_PRIVATE_KEY` | App signing key in PEM format, with newlines or escaped `\n` |
| `TEAM_SESSION_SECRET` | Random secret, e.g. the output of `openssl rand -hex 32` |
| `TEAM_ACCESS` | Defaults to `team`. Only `public` lets all authenticated GitHub users create links. Set the GitHub App to public so others can install it. |
| `TEAM_MEMBER_IDS` | Comma-separated numeric GitHub user IDs for team mode. An empty list denies all senders in team mode. |
| `TEAM_DATABASE_URL` | Neon Postgres connection string |

## What a link grants

- Public mode allows 30 create requests per GitHub user per minute. Revoking links is independent of this limit. In either mode the app verifies repository administration rights before issuing invites.
- **Anyone with the link** can authorize a GitHub account and claim an available spot. Share links privately. The sender allowlist does not restrict guests.
- Organization repositories default to read access. Personal private repositories grant write access. Invite expiry limits when a link can be claimed. It does not expire a collaborator’s access.
- Revoking a link blocks new claims. Remove existing collaborators and cancel outstanding GitHub invitations separately on GitHub.
- The bot reserves a spot before contacting GitHub. Pending and uncertain results hold the spot. Rechecking looks for the existing invitation instead of issuing another one. The dashboard records the last observed result. It does not subscribe to GitHub webhooks.
- Treat invite URLs, logs, cookies and database backups as sensitive. Redact invite paths and OAuth query strings from access logs. Use request limits at your reverse proxy before exposing the service to untrusted traffic.

## Development

```sh
pnpm lint
pnpm typecheck
pnpm test
# In a second terminal with the demo running:
pnpm test:smoke
```

The smoke test creates and revokes demo invites. Tests use local fixtures and simulated GitHub responses. See [the bot module](src/bot) for the OAuth exchange, repository discovery, membership checks and invitation logic. The web application and bot run together in one Node.js process.

Released under the [MIT License](LICENSE).
