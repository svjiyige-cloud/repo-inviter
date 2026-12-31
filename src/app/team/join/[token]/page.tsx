import { getTranslations } from "next-intl/server";
import { load, tokenPattern } from "@/lib/team/session";
import { database } from "@/lib/team/store";
import { allowed, configured, preview } from "@/lib/team/settings";
import { state, type Claim } from "@/lib/team/model";
import { Notify } from "../notify";
import { Artwork, Icon } from "../../art";

type Receipt = { token: string; status: Claim["status"] | "closed"; login: string };
export default async function Join({ params, searchParams }: PageProps<"/team/join/[token]">) {
  const t = await getTranslations("team");
  const { token } = await params;
  const { error } = await searchParams;
  const row = configured() && tokenPattern.test(token) ? await (await database()).read(token) : null;
  const receipt = await load<Receipt>("ri_result");
  const link = row && allowed(row.creator) ? row.link : null;
  const result = receipt?.token === token && !error ? receipt.status : null;
  const status = link ? state(link, new Date().getTime()) : "unavailable";
  const done = result === "already" || result === "joined";
  const pending = result === "pending" || result === "checking";
  const show = link && (status === "active" || done || pending);
  return (
    <main className="center">
      <section className="panel welcome">
        <Artwork />
        {result && <Notify />}
        {show ? (
          <>
            <small>{result ? "@" + receipt?.login : t("join.issuer", { login: link.issuer })}</small>
            <h1>{link.repo.full}</h1>
            <p>
              {result ? t("join.result." + result) : error ? t("authError") : t("join." + link.access)}
            </p>
            {!done && (
              <form method="post" action="/team/auth">
                <input type="hidden" name="invite" value={token} />
                <button className="primary">
                  {t(pending ? "join.check" : preview() ? "join.demo" : "join.authorize")}
                  <Icon name="arrow" />
                </button>
              </form>
            )}
            {!preview() && (done || pending) && (
              <a
                className="textBtn"
                href={"https://github.com/" + link.repo.full + (pending ? "/invitations" : "")}
              >
                {t(pending ? "join.accept" : "join.open")} ↗
              </a>
            )}
            {preview() && <small>{t("join.local")}</small>}
            {preview() && done && (
              <a className="textBtn" href="/team">
                {t("join.back")} <Icon name="arrow" />
              </a>
            )}
          </>
        ) : (
          <>
            <h1>{t("join.closed." + status)}</h1>
            <p>{t("join.renew")}</p>
          </>
        )}
      </section>
    </main>
  );
}
