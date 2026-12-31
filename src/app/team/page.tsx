import { getTranslations } from "next-intl/server";
import { session } from "@/lib/team/session";
import { config, configured, preview, publicAccess } from "@/lib/team/settings";
import { Artwork, Icon } from "./art";
import { Workspace } from "./workspace";

export default async function Team({ searchParams }: PageProps<"/team">) {
  const t = await getTranslations("team");
  const user = await session();
  const { error } = await searchParams;
  const demo = preview();
  if (!user)
    return (
      <main className="center">
        <section className="panel welcome">
          <Artwork />
          <h1>{t("login.title")}</h1>
          <p>
            {t("login.intro")}
            <br />
            {t("login.guest")}
          </p>
          {error && <p className="warning">{t(error === "denied" && !publicAccess() ? "login.denied" : "authError")}</p>}
          {configured() ? (
            <>
              <form method="post" action="/team/auth">
                <button className="primary">
                  {t(demo ? "login.demo" : "login.authorize")}
                  <Icon name="arrow" />
                </button>
              </form>
              <small>{t(demo ? "login.local" : publicAccess() ? "login.public" : "login.members")}</small>
            </>
          ) : (
            <p role="status">{t("login.setup")}</p>
          )}
        </section>
      </main>
    );
  return (
    <Workspace
      key={user.id}
      account={user.id}
      login={user.login}
      demo={demo}
      install={demo ? "" : "https://github.com/apps/" + config().slug + "/installations/new"}
    />
  );
}
