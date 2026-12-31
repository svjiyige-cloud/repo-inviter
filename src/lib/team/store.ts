import { randomBytes } from "node:crypto";
import { neon } from "@neondatabase/serverless";
import { appId, preview } from "./settings";
import type { Invitation, Repo, Draft, Claim } from "./model";

export const schema = `CREATE TABLE IF NOT EXISTS team_invitations (
  token TEXT PRIMARY KEY,
  app BIGINT NOT NULL,
  creator BIGINT NOT NULL,
  request TEXT NOT NULL,
  created BIGINT NOT NULL,
  version INTEGER NOT NULL DEFAULT 0,
  payload TEXT NOT NULL,
  UNIQUE (app, creator, request)
)`;
type Row = { creator: number | string; version: number; payload: string };
type Value = number | string;
export type Query = (sql: string, values: Value[]) => Promise<Row[]>;

export function store(query: Query, app: number) {
  async function read(token: string) {
    const [row] = await query("SELECT * FROM team_invitations WHERE app=$1 AND token=$2", [app, token]);
    return (
      row && {
        creator: Number(row.creator),
        version: row.version,
        link: JSON.parse(row.payload) as Invitation,
      }
    );
  }
  async function list(id: number) {
    const rows = await query(
      "SELECT payload FROM team_invitations WHERE app=$1 AND creator=$2 ORDER BY created DESC",
      [app, id],
    );
    return rows.map((row) => JSON.parse(row.payload) as Invitation);
  }
  async function create(
    id: number,
    issuer: string,
    repo: Repo,
    d: Draft,
    claims: Claim[] = [],
    created = Date.now(),
  ) {
    const link: Invitation = {
      creator: id,
      issuer,
      token: randomBytes(24).toString("base64url"),
      repo,
      access: d.access,
      limit: d.limit,
      created,
      expires: created + d.days * 86400000,
      revoked: false,
      claims,
    };
    const [row] = await query(
      `INSERT INTO team_invitations (token,app,creator,request,created,payload)
      VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT (app,creator,request)
      DO UPDATE SET request=excluded.request RETURNING payload`,
      [link.token, app, id, d.request, created, JSON.stringify(link)],
    );
    return JSON.parse(row.payload) as Invitation;
  }
  // Capacity, revocation and claims share one version. Never issue a GitHub
  // write until the reservation has won this compare-and-swap.
  async function change<T>(token: string, mutate: (link: Invitation, creator: number) => T | undefined) {
    for (let attempt = 0; attempt < 8; attempt++) {
      const row = await read(token);
      if (!row) return;
      const result = mutate(row.link, row.creator);
      if (result === undefined) return;
      const updated = await query(
        `UPDATE team_invitations SET payload=$1,version=version+1
        WHERE app=$2 AND token=$3 AND version=$4 RETURNING version`,
        [JSON.stringify(row.link), app, token, row.version],
      );
      if (updated.length) return result;
    }
    throw new Error("Concurrent update");
  }
  function revoke(id: number, token: string) {
    return change(token, (link, creator) => {
      if (creator !== id) return;
      link.revoked = true;
      return link;
    });
  }
  return { create, list, read, change, revoke };
}

export type Store = ReturnType<typeof store>;
export async function database() {
  if (process.env.NODE_ENV === "development" && preview()) {
    const { sandbox } = await import("./sandbox");
    return sandbox();
  }
  const sql = neon(process.env.TEAM_DATABASE_URL!, { fetchOptions: { cache: "no-store" } });
  return store(async (text, values) => (await sql.query(text, values)) as Row[], appId());
}
