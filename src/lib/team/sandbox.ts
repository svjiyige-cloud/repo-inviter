import { DatabaseSync } from "node:sqlite";
import { randomUUID } from "node:crypto";
import { schema, rateSchema, store, type Query, type Store } from "./store";
import { preview } from "./settings";
import type { Repo } from "./model";

export const sampleRepos: Repo[] = [
  "acme/design-system",
  "acme/web-console",
  "acme/icons",
  "lin/ui-lab",
  "acme/api-client",
].map((full, i) => ({ id: i + 1, full, installation: 10, personal: i === 3 }));

export function memoryStore() {
  const db = new DatabaseSync(":memory:");
  db.exec(schema);
  db.exec(rateSchema);
  const query: Query = async (text, args) => {
    const values: (string | number)[] = [];
    const sql = text.replace(/\$(\d+)/g, (_, n) => {
      values.push(args[Number(n) - 1]);
      return "?";
    });
    return db.prepare(sql).all(...values) as Awaited<ReturnType<Query>>;
  };
  return store(query, 1);
}
async function seed() {
  const db = memoryStore();
  const now = Date.now();
  for (const [index, days, age, count] of [
    [0, 7, 1, 1],
    [1, 14, 3, 2],
    [3, 7, 5, 0],
    [2, 1, 6, 1],
  ]) {
    const repo = sampleRepos[index];
    await db.create(
      101,
      "lin",
      repo,
      {
        repository: repo.id,
        access: index === 1 || repo.personal ? "push" : "pull",
        days,
        limit: [5, 10, 3, 1][index],
        request: randomUUID(),
      },
      ["yuki", "noah"].slice(0, count).map((login, i) => ({
        id: i + 200,
        login,
        status: "joined",
        at: now - age * 72000000,
      })),
      now - age * 86400000,
    );
  }
  return db;
}
export function sandbox() {
  if (!preview()) throw new Error("Preview disabled");
  const g = globalThis as typeof globalThis & { teamPreview?: Promise<Store> };
  return (g.teamPreview ??= seed());
}
