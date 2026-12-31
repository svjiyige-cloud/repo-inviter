// Run only against the local, in-memory preview.
import { strict as assert } from "node:assert";
import { randomUUID } from "node:crypto";
const origin = "http://localhost:" + (process.env.PORT || "3471");
const cookies = new Map();
async function request(path, body, from = origin) {
  const res = await fetch(origin + path, {
    redirect: "manual",
    headers: { Origin: from, Cookie: [...cookies].map(([k, v]) => k + "=" + v).join("; ") },
    method: body ? "POST" : "GET",
    body,
  });
  for (const c of res.headers.getSetCookie()) {
    const [key, value] = c.split(";")[0].split("=");
    cookies.set(key, value);
  }
  return res;
}
async function auth(invite = "") {
  const start = await request("/team/auth", new URLSearchParams({ invite }));
  const location = new URL(start.headers.get("location"));
  assert.equal(location.origin, origin);
  assert.equal(location.searchParams.get("code"), "preview");
  const end = await request(location.pathname + location.search);
  assert.equal(end.status, 303);
  assert.equal(end.headers.get("location"), origin + (invite ? "/team/join/" + invite : "/team"));
  const replay = await request(location.pathname + location.search);
  assert.match(replay.headers.get("location"), /error=state/);
}
const api = "/team/api?account=101";
assert.equal((await request(api)).status, 401);
assert.equal((await request("/dashboard")).status, 404);
assert.equal((await request("/api/v1/links")).status, 404);
await auth();
assert.equal((await request(api)).status, 200);
assert.equal((await request("/team/api?account=102")).status, 401);
const draft = {
  action: "create",
  repository: 1,
  access: "pull",
  limit: 1,
  days: 1,
  request: randomUUID(),
};
assert.equal((await request(api, JSON.stringify(draft), "https://other.invalid")).status, 403);
assert.equal((await request(api, JSON.stringify({ ...draft, repository: 999 }))).status, 403);
assert.equal((await request(api, JSON.stringify({ ...draft, repository: 4 }))).status, 403);
assert.equal((await request(api, JSON.stringify({ ...draft, access: "admin" }))).status, 400);
const create = async (body) => (await (await request(api, JSON.stringify(body))).json()).link;
const row = await create(draft);
assert.equal((await create(draft)).token, row.token);
await auth(row.token);
const after = await create(draft);
assert.equal(after.claims.length, 1);
assert.equal(after.claims[0].status, "joined");
const other = await create({ ...draft, request: randomUUID() });
assert.equal((await create({ action: "revoke", token: other.token })).revoked, true);
await auth(other.token);
assert.equal((await create({ action: "revoke", token: other.token })).claims.length, 0);
await request("/team/auth", new URLSearchParams({ logout: "1" }));
assert.equal((await request(api)).status, 401);
console.log("Preview auth, account boundaries, link lifecycle and logout passed");
