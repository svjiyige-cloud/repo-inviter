"use client";

import { useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";
import { MoonIcon, SunIcon } from "./icons";

const KEY = "theme";

/** 当前视觉是否暗色：data-theme 手动覆盖优先，否则跟随系统 */
function resolvedDark(): boolean {
  const t = document.documentElement.dataset.theme;
  if (t === "dark") return true;
  if (t === "light") return false;
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

/** 订阅外部变化：data-theme 被改（含本组件 toggle）或系统明暗切换 */
function subscribeTheme(callback: () => void) {
  const mq = window.matchMedia("(prefers-color-scheme: dark)");
  mq.addEventListener("change", callback);
  const observer = new MutationObserver(callback);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme"],
  });
  return () => {
    mq.removeEventListener("change", callback);
    observer.disconnect();
  };
}

/**
 * 明暗切换：点击按当前视觉取反——跟随系统（浅色）点一下直接进暗色，
 * 不会再出现「切到浅色但视觉没变化」的空拍。写 <html data-theme> + localStorage 记忆。
 */
export function ThemeSwitcher({ className = "" }: { className?: string }) {
  const t = useTranslations("team");
  const dark = useSyncExternalStore(subscribeTheme, resolvedDark, () => false);

  const toggle = () => {
    const next = resolvedDark() ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    localStorage.setItem(KEY, next);
  };

  const title = dark ? t("themeDark") : t("themeLight");

  return (
    <button
      type="button"
      onClick={toggle}
      title={title}
      aria-label={title}
      className={`hover:text-accent ${className}`}
    >
      {dark ? <MoonIcon className="size-3.5" /> : <SunIcon className="size-3.5" />}
    </button>
  );
}
