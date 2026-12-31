import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { authenticate, authorizeUrl } from "@/bot/oauth";
import { claim } from "@/lib/team/claim";
import { database } from "@/lib/team/store";
import { preview, origin, allowed, configured } from "@/lib/team/settings";
import { load, save, tokenPattern, validHost, validPost } from "@/lib/team/session";

type Flow = { nonce: string; invite: string };
const redirect = (path: string) => Response.redirect(origin() + path, 303);
const reject = () => new Response(null, { status: 403 });

export async function POST(req: Request) {
  if (!(await validHost()) || !validPost(req)) return reject();
  const form = await req.formData();
  if (form.get("logout")) {
    const jar = await cookies();
    jar.delete("ri_team");
    jar.delete("ri_flow");
    jar.delete("ri_result");
    return redirect("/team");
  }
  if (!configured()) return new Response(null, { status: 503 });
  const invite = String(form.get("invite") || "");
  if (invite && !tokenPattern.test(invite)) return reject();
  const nonce = randomBytes(24).toString("base64url");
  await save("ri_flow", { nonce, invite }, 600);
  if (preview()) return redirect("/team/auth?state=" + nonce + "&code=preview");
  const url = authorizeUrl(nonce);
  return Response.redirect(url, 303);
}

export async function GET(req: Request) {
  if (!(await validHost())) return reject();
  const params = new URL(req.url).searchParams;
  const flow = await load<Flow>("ri_flow");
  if (!flow || flow.nonce !== params.get("state")) return redirect("/team?error=state");
  (await cookies()).delete("ri_flow");
  const path = flow.invite ? "/team/join/" + flow.invite : "/team";
  const code = params.get("code");
  if (!code) return redirect(path + "?error=cancel");
  try {
    const member = preview()
      ? flow.invite
        ? { login: "alex", id: 102, token: "demo" }
        : { login: "lin", id: 101, token: "demo" }
      : await authenticate(code);
    if (!flow.invite) {
      if (!allowed(member.id)) {
        (await cookies()).delete("ri_team");
        return redirect("/team?error=denied");
      }
      await save("ri_team", member, 7 * 3600);
    } else {
      const status = await claim(await database(), flow.invite, member);
      await save("ri_result", { token: flow.invite, login: member.login, status }, 600);
    }
    return redirect(path);
  } catch {
    return redirect(path + "?error=auth");
  }
}
