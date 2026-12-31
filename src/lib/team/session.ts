import { EncryptJWT, jwtDecrypt } from "jose";
import { cookies, headers } from "next/headers";
import { allowed, key, origin, preview } from "./settings";
import type { Member } from "./model";

export const tokenPattern = /^[A-Za-z0-9_-]{32}$/;
export async function validHost() {
  return !!process.env.TEAM_ORIGIN && (await headers()).get("host") === new URL(origin()).host;
}
export function validPost(req: Request) {
  return req.headers.get("origin") === origin();
}
export async function save(name: string, value: object, seconds: number) {
  const jwt = await new EncryptJWT({ ...value })
    .setProtectedHeader({ alg: "dir", enc: "A256GCM" })
    .setAudience(name)
    .setIssuedAt()
    .setExpirationTime(Math.floor(Date.now() / 1000) + seconds)
    .encrypt(key());
  (await cookies()).set(name, jwt, {
    sameSite: "lax",
    path: "/",
    httpOnly: true,
    secure: !preview(),
    maxAge: seconds,
  });
}
export async function load<T>(name: string) {
  const cookie = (await cookies()).get(name);
  if (!cookie) return null;
  try {
    const { payload } = await jwtDecrypt(cookie.value, key(), { audience: name });
    return payload as T;
  } catch {
    return null;
  }
}
export async function session() {
  if (!(await validHost())) return null;
  const account = await load<Member>("ri_team");
  return account && allowed(account.id) ? account : null;
}
