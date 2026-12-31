import type { Store } from "./store";
import { state, type Claim, type Invitation, type Member } from "./model";
import { allowed } from "./settings";
import { deliver } from "../../bot/invitations";

export async function claim(
  db: Store,
  token: string,
  user: Member,
  send = deliver,
  canIssue = allowed,
): Promise<Claim["status"] | "closed"> {
  const reservation = await db.change(token, (link, creator) => {
    if (!canIssue(creator) || creator !== link.creator) return;
    const existing = link.claims.find((c) => c.id === user.id);
    if (existing && existing.status !== "failed") {
      const reconcile =
        existing.status === "pending" ||
        (existing.status === "checking" && Date.now() - existing.at > 30000);
      return { link, status: existing.status, run: reconcile, reconcile };
    }
    if (state(link, Date.now()) !== "active") return;
    const record: Claim = { id: user.id, login: user.login, at: Date.now(), status: "checking" };
    if (existing) Object.assign(existing, record);
    else link.claims.push(record);
    return { link, status: record.status, run: true, reconcile: false };
  });
  if (!reservation) return "closed";
  if (!reservation.run) return reservation.status;
  const result = await send(reservation.link, user, reservation.reconcile);
  return (
    (await db.change(token, (link: Invitation) => {
      const row = link.claims.find((c) => c.id === user.id)!;
      if (row.status === "checking" || row.status === "pending") row.status = result;
      return row.status;
    })) ?? "checking"
  );
}
