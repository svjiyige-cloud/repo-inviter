import { publicAccess } from "@/lib/team/settings";
import { database } from "@/lib/team/store";
import { GithubApiError, repositories } from "@/bot/invitations";
import { session, tokenPattern, validPost } from "@/lib/team/session";
import { validDraft } from "@/lib/team/model";

function reply(data: object, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}
function error(e: unknown) {
  if (e instanceof GithubApiError && e.status === 401) return reply({ error: "reauthorize" }, 401);
  return reply({ error: "service" }, 503);
}
function sameAccount(req: Request, user: { id: number } | null) {
  return user && new URL(req.url).searchParams.get("account") === String(user.id);
}
function changed() {
  return Response.json(
    { error: "session" },
    { status: 401, headers: { "X-Team-Session": "changed", "Cache-Control": "no-store" } },
  );
}
export async function GET(req: Request) {
  const user = await session();
  if (!user || !sameAccount(req, user)) return changed();
  try {
    if (new URL(req.url).searchParams.has("repos"))
      return reply({ repos: await repositories(user.token) });
    return reply({ links: await (await database()).list(user.id) });
  } catch (e) {
    return error(e);
  }
}
export async function POST(req: Request) {
  const user = await session();
  if (!user || !sameAccount(req, user)) return changed();
  if (!validPost(req)) return reply({ error: "origin" }, 403);
  const body = await req.json().catch(() => null);
  try {
    const db = await database();
    if (body?.action === "revoke" && typeof body.token === "string" && tokenPattern.test(body.token)) {
      const link = await db.revoke(user.id, body.token);
      return link ? reply({ link }) : reply({ error: "missing" }, 404);
    }
    if (body?.action !== "create" || !validDraft(body)) return reply({ error: "invalid" }, 400);
    if (publicAccess() && !(await db.allowCreation(user.id))) return reply({ error: "rate" }, 429);
    const repo = (await repositories(user.token)).find((r) => r.id === body.repository);
    if (!repo || (repo.personal && body.access !== "push")) return reply({ error: "permission" }, 403);
    return reply({ link: await db.create(user.id, user.login, repo, body) });
  } catch (e) {
    return error(e);
  }
}
