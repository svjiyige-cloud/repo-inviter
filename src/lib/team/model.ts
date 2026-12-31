export type Repo = { id: number; installation: number; full: string; personal: boolean };
export type Member = { id: number; login: string; token: string };
export type Access = "pull" | "push";
export type Claim = {
  id: number;
  login: string;
  at: number;
  status: "checking" | "pending" | "joined" | "already" | "failed";
};
export type Invitation = {
  token: string;
  issuer: string;
  creator: number;
  repo: Repo;
  access: Access;
  limit: number;
  created: number;
  expires: number;
  revoked: boolean;
  claims: Claim[];
};
export type Draft = {
  repository: number;
  access: Access;
  days: number;
  limit: number;
  request: string;
};
export const durations = [1, 7, 14, 30];
export const capacities = [1, 3, 5, 10, 20];
export function used(invite: Invitation) {
  return invite.claims.filter((c) => c.status !== "failed" && c.status !== "already").length;
}
export function state(invite: Invitation, now: number) {
  if (invite.revoked) return "revoked";
  if (invite.expires <= now) return "expired";
  if (used(invite) >= invite.limit) return "full";
  return "active";
}
export function validDraft(input: unknown): input is Draft {
  if (!input || typeof input !== "object") return false;
  const d = input as Draft;
  return (
    d &&
    Number.isSafeInteger(d.repository) &&
    durations.includes(d.days) &&
    capacities.includes(d.limit) &&
    (d.access === "pull" || d.access === "push") &&
    typeof d.request === "string" &&
    /^[0-9a-f-]{36}$/.test(d.request)
  );
}
