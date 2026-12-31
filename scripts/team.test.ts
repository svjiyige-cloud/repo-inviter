import { test } from "node:test";
import { strict as assert } from "node:assert";
import { randomUUID } from "node:crypto";
import { memoryStore, sampleRepos } from "../src/lib/team/sandbox";
import { claim } from "../src/lib/team/claim";
import { used, validDraft, type Draft } from "../src/lib/team/model";
import { eligible, inviteWithToken, repositories } from "../src/bot/invitations";
import { allowed } from "../src/lib/team/settings";

const draft: Draft = { repository: 1, access: "pull", days: 1, limit: 1, request: randomUUID() };
const actor = (id: number) => ({ id, login: "user" + id, token: "local" });
const ok = () => true;
async function setup(created = Date.now()) {
  const db = memoryStore();
  const { token } = await db.create(1, "owner", sampleRepos[0], draft, [], created);
  return { db, token };
}

test("only explicitly listed team ids can issue in team mode", (t) => {
  const before = process.env;
  t.after(() => {
    process.env = before;
  });
  process.env = { ...before, TEAM_ACCESS: "team", TEAM_PREVIEW: "0" };
  process.env.TEAM_MEMBER_IDS = "42, 123";
  assert(allowed(42) && allowed(123) && !allowed(2) && !allowed(0));
  delete process.env.TEAM_MEMBER_IDS;
  assert(!allowed(42));
});
test("public senders still need a valid identity and can only manage their own links", async (t) => {
  const before = process.env;
  t.after(() => {
    process.env = before;
  });
  process.env = { ...before, TEAM_PREVIEW: "0", TEAM_MEMBER_IDS: "1", TEAM_ACCESS: "public" };
  assert(allowed(2) && allowed(3));
  for (const invalid of [0, -1, NaN, 1.5, Number.MAX_SAFE_INTEGER + 1]) assert(!allowed(invalid));
  const db = memoryStore();
  const a = await db.create(2, "two", sampleRepos[0], draft);
  const b = await db.create(3, "three", sampleRepos[1], draft);
  assert.deepEqual(await db.list(2), [a]);
  assert.deepEqual(await db.list(3), [b]);
  assert.equal(await db.revoke(3, a.token), undefined);
  assert.equal(await claim(db, a.token, actor(4), async () => "joined"), "joined");
  process.env.TEAM_ACCESS = "invalid";
  assert(!allowed(2));
  assert.equal(await claim(db, b.token, actor(4), async () => assert.fail()), "closed");
});

test("public repository picker uses the sender's own authorized admin installations", async (t) => {
  const before = process.env;
  t.after(() => {
    process.env = before;
  });
  process.env = { ...before, TEAM_ACCESS: "public", TEAM_PREVIEW: "0" };
  t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    const user = (init.headers as Record<string, string>).Authorization;
    if (url.includes("/user/installations?"))
      return Response.json({ installations: user === "Bearer two" ? [] :
        [{ id: 80, permissions: { administration: "write" } },
         { id: 81, permissions: { administration: "read" } },
         { id: 82, suspended_at: "yesterday", permissions: { administration: "write" } }] });
    assert.equal(user, "Bearer one");
    assert(url.includes("/user/installations/80/repositories?"));
    const repo = { id: 9, full_name: "org/code", private: true, owner: { type: "Organization" } };
    return Response.json({ repositories: [
      { ...repo, permissions: { admin: true } },
      { ...repo, id: 10, full_name: "org/other", permissions: { admin: false } },
    ] });
  });
  assert.deepEqual(await repositories("one"), [{ id: 9, full: "org/code", personal: false, installation: 80 }]);
  assert.deepEqual(await repositories("two"), []);
});

test("public issue throttling is per sender and resets next minute", async () => {
  const db = memoryStore();
  for (let i = 0; i < 30; i++) assert(await db.allowCreation(42, 100));
  assert(!(await db.allowCreation(42, 59000)));
  assert(await db.allowCreation(43, 59000));
  assert(await db.allowCreation(42, 60000));
});

test("no public, archived, disabled or non-admin repos", () => {
  const r = {
    id: 1,
    full_name: "a/b",
    owner: { type: "User" },
    private: true,
    archived: false,
    disabled: false,
    permissions: { admin: true },
  };
  assert(eligible(r));
  for (const patch of [
    { private: false },
    { archived: true },
    { disabled: true },
    { permissions: {} },
    { permissions: { admin: false } },
  ])
    assert(!eligible({ ...r, ...patch }));
});
test("invalid settings rejected", () => {
  assert(validDraft(draft));
  for (const patch of [{ days: 0 }, { limit: 0 }, { limit: 1.5 }, { access: "admin" }, { request: "" }])
    assert(!validDraft({ ...draft, ...patch }));
});
test("idempotent issue, tenant isolation, creator-owned revocation", async () => {
  const { db, token } = await setup();
  assert.equal((await db.create(1, "owner", sampleRepos[0], draft)).token, token);
  assert.equal((await db.list(1)).length, 1);
  assert.deepEqual(await db.list(2), []);
  assert.equal(await db.revoke(2, token), undefined);
  assert.equal((await db.read(token)).link.revoked, false);
  assert.notEqual((await db.create(2, "other", sampleRepos[0], draft)).token, token);
  await db.revoke(1, token);
  assert.equal(await claim(db, token, actor(9), async () => assert.fail(), ok), "closed");
});
test("expired and offboarded issuers cannot grant access", async () => {
  for (const created of [0, Date.now()]) {
    const { db, token } = await setup(created);
    assert.equal(
      await claim(
        db,
        token,
        actor(2),
        async () => assert.fail(),
        () => !created,
      ),
      "closed",
    );
  }
});
test("twenty concurrent callbacks for one slot invoke GitHub exactly once", async () => {
  const { db, token } = await setup();
  let sent = 0;
  const results = await Promise.all(
    Array.from({ length: 20 }, (_, i) =>
      claim(
        db,
        token,
        actor(i + 2),
        async () => {
          sent++;
          return "joined";
        },
        ok,
      ),
    ),
  );
  assert.equal(sent, 1);
  assert.equal(results.filter((r) => r === "closed").length, 19);
  assert.equal(used((await db.read(token)).link), 1);
  assert.equal(await claim(db, token, actor(2), async () => assert.fail(), ok), "joined");
});
test("definitive failure releases slot, pending only reconciles and never uses two slots", async () => {
  const { db, token } = await setup();
  assert.equal(await claim(db, token, actor(2), async () => "failed", ok), "failed");
  assert.equal(await claim(db, token, actor(3), async () => "pending", ok), "pending");
  assert.equal(
    await claim(
      db,
      token,
      actor(3),
      async (_l, _u, reconcile) => {
        assert(reconcile);
        return "joined";
      },
      ok,
    ),
    "joined",
  );
  assert.equal(used((await db.read(token)).link), 1);
});
test("unknown write result holds its slot without automatic resend", async () => {
  const { db, token } = await setup();
  assert.equal(await claim(db, token, actor(2), async () => "checking", ok), "checking");
  assert.equal(await claim(db, token, actor(3), async () => assert.fail(), ok), "closed");
  assert.equal(await claim(db, token, actor(2), async () => assert.fail(), ok), "checking");
});

test("GitHub requests pin identity, preserve existing collaborators, and use the correct tokens", async (t) => {
  const { db, token } = await setup();
  const { link } = await db.read(token);
  const recipient = actor(7);
  let member = true;
  let issuer = 1;
  let accept = false;
  let moved = false;
  const writes: string[] = [];
  t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    const auth = (init.headers as Record<string, string>).Authorization;
    if (init.method === "PATCH") {
      writes.push("PATCH " + auth + " " + url.split("/").pop());
      return new Response(null, { status: accept ? 204 : 403 });
    }
    if (init.method === "PUT") {
      writes.push("PUT " + auth + " " + init.body);
      return Response.json({ id: 84, invitee: { id: 7 } }, { status: 201 });
    }
    if (url.endsWith("/permission")) return Response.json({ permission: "admin", user: { id: issuer } });
    if (url.endsWith("/user7")) return new Response(null, { status: member ? 204 : 404 });
    if (url.includes("/invitations?")) return Response.json([{ id: 84, invitee: { id: 7 } }]);
    return Response.json({
      full_name: link.repo.full,
      id: moved ? 5 : 1,
      private: true,
      owner: { type: "Organization" },
    });
  });
  const run = (reconcile = false) => inviteWithToken(link, recipient, reconcile, "app");
  assert.equal(await run(), "already");
  member = false;
  moved = true;
  assert.equal(await run(), "failed");
  moved = false;
  issuer = 8;
  assert.equal(await run(), "failed");
  assert.deepEqual(writes, []);
  issuer = 1;
  assert.equal(await run(), "pending");
  accept = true;
  assert.equal(await run(true), "joined");
  assert.deepEqual(writes, [
    'PUT Bearer app {"permission":"pull"}',
    "PATCH Bearer local 84",
    "PATCH Bearer local 84",
  ]);
});

test("incomplete production setup keeps sign-in disabled", async (t) => {
  const { configured } = await import("../src/lib/team/settings");
  const before = process.env;
  t.after(() => {
    process.env = before;
  });
  process.env = {
    ...before,
    NODE_ENV: "production",
    TEAM_PREVIEW: "1",
    TEAM_ORIGIN: "https://invites.example.com",
    TEAM_SESSION_SECRET: "x".repeat(32),
    TEAM_APP_ID: "42",
    TEAM_APP_SLUG: "example",
    TEAM_CLIENT_ID: "example",
    TEAM_CLIENT_SECRET: "example",
    TEAM_PRIVATE_KEY: "example",
    TEAM_DATABASE_URL: "example",
  };
  assert(configured());
  for (const key of [
    "TEAM_ORIGIN", "TEAM_SESSION_SECRET", "TEAM_APP_ID", "TEAM_APP_SLUG",
    "TEAM_CLIENT_ID", "TEAM_CLIENT_SECRET", "TEAM_PRIVATE_KEY", "TEAM_DATABASE_URL",
  ]) {
    const value = process.env[key];
    delete process.env[key];
    assert(!configured(), key);
    process.env[key] = value;
  }
});
