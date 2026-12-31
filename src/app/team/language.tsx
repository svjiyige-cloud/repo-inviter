"use client";

import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useOptimistic, useTransition } from "react";
import { isLocale, type Locale } from "@/i18n/locale";
import { Picker } from "./picker";

export function Language({ preference }: { preference: Locale | "auto" }) {
  const locale = useLocale();
  const t = useTranslations("team");
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [selection, setSelection] = useOptimistic<string>(preference);
  const current = selection === "auto" ? locale : selection;
  return (
    <Picker
      name={t("language")}
      kind="language"
      value={selection}
      display={current === "zh" ? "中文" : "EN"}
      icon={
        <svg
          viewBox="0 0 24 24"
          width="16"
          height="16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          aria-hidden
        >
          <circle cx="12" cy="12" r="9.5" />
          <ellipse cx="12" cy="12" rx="4.25" ry="9.5" />
          <path d="M2.5 12h19" />
        </svg>
      }
      items={[
        { value: "auto", label: t("automatic") },
        { value: "zh", label: "中文", lang: "zh" },
        { value: "en", label: "English", lang: "en" },
      ]}
      onChange={(next) => {
        document.cookie = isLocale(next)
          ? `locale=${next}; path=/; max-age=31536000; samesite=lax`
          : "locale=; path=/; max-age=0; samesite=lax";
        startTransition(() => {
          setSelection(next);
          router.refresh();
        });
      }}
    />
  );
}
