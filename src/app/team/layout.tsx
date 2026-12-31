import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { isLocale } from "@/i18n/locale";
import { Language } from "./language";
import { notFound } from "next/navigation";
import { validHost } from "@/lib/team/session";
import { preview, publicAccess } from "@/lib/team/settings";
import { ThemeSwitcher } from "@/components/ThemeSwitcher";
import { Icon } from "./art";
import "./team.css";

export default async function Layout({ children }: { children: React.ReactNode }) {
  if (!(await validHost())) notFound();
  const t = await getTranslations("team");
  const preference = (await cookies()).get("locale")?.value;
  return (
    <div className="team">
      <header>
        <div className="wrap bar">
          <a href="/team" className="wordmark" aria-label="Repo Inviter">
            <b>
              <Icon name="link" size={22} />
            </b>
            Repo Inviter
          </a>
          {!publicAccess() && (
            <span className="internal">{t(preview() ? "preview" : "team")}</span>
          )}
          <Language preference={isLocale(preference) ? preference : "auto"} />
          <ThemeSwitcher className="switch" />
        </div>
      </header>
      {children}
    </div>
  );
}
