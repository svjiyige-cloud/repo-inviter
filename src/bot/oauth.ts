import { config, origin } from "../lib/team/settings";

const callback = () => origin() + "/team/auth";

export function authorizeUrl(state: string) {
  const params = new URLSearchParams({ client_id: config().clientId, redirect_uri: callback(), state });
  return "https://github.com/login/oauth/authorize?" + params;
}

export async function authenticate(code: string) {
  const { clientId, clientSecret } = config();
  const res = await fetch("https://github.com/login/oauth/access_token", {
    method: "POST",
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(12000),
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify({
      client_id: clientId,
      client_secret: clientSecret,
      code,
      redirect_uri: callback(),
    }),
  });
  if (!res.ok) throw new Error("OAuth exchange failed");
  const { access_token: token } = await res.json();
  if (!token || typeof token !== "string") throw new Error("Authorization was denied");
  const profile = await fetch("https://api.github.com/user", {
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(12000),
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: "Bearer " + token,
      "User-Agent": "repo-inviter",
    },
  });
  if (!profile.ok) throw new Error("Could not verify account");
  const { id, login } = await profile.json();
  if (!Number.isSafeInteger(id) || id < 1 || typeof login !== "string" || !login)
    throw new Error("Invalid GitHub profile");
  return { id, login, token };
}
