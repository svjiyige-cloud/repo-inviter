import { createHash } from "node:crypto";

export function preview() {
  return process.env.NODE_ENV === "development" && process.env.TEAM_PREVIEW === "1";
}
export function configured() {
  if (preview()) return true;
  try {
    config();
    key();
    return !!process.env.TEAM_DATABASE_URL;
  } catch {
    return false;
  }
}
export function origin() {
  const url = new URL(process.env.TEAM_ORIGIN || "https://disabled.invalid");
  if (preview() ? url.hostname !== "localhost" : !process.env.TEAM_ORIGIN || url.protocol !== "https:")
    throw new Error("Invalid team origin");
  return url.origin;
}
export function publicAccess() {
  return !preview() && process.env.TEAM_ACCESS === "public";
}
export function allowed(id: number) {
  if (!Number.isSafeInteger(id) || id <= 0) return false;
  if (preview()) return id === 101;
  if (publicAccess()) return true;
  return (process.env.TEAM_MEMBER_IDS || "").split(",").some((v) => v.trim() === String(id));
}
export function appId() {
  if (preview()) return 1;
  const id = Number(process.env.TEAM_APP_ID);
  if (!Number.isSafeInteger(id) || id <= 0) throw new Error("Missing team app");
  return id;
}
export function key() {
  const secret = process.env.TEAM_SESSION_SECRET;
  if (!secret || secret.length < 32) throw new Error("Missing team session secret");
  return createHash("sha256").update(secret).update(origin()).update(String(appId())).digest();
}
export function config() {
  const {
    TEAM_APP_SLUG: slug,
    TEAM_CLIENT_ID: clientId,
    TEAM_CLIENT_SECRET: clientSecret,
    TEAM_PRIVATE_KEY: pem,
  } = process.env;
  if (!slug || !clientId || !clientSecret || !pem || preview())
    throw new Error("Missing team credentials");
  return {
    appId: appId(),
    slug,
    clientId,
    clientSecret,
    privateKey: pem.replace(/\\n/g, "\n"),
  };
}
