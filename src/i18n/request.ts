import { cookies, headers } from "next/headers";
import { getRequestConfig } from "next-intl/server";
import { resolveLocale } from "./locale";

export { locales, defaultLocale, type Locale } from "./locale";

export default getRequestConfig(async () => {
  const [store, requestHeaders] = await Promise.all([cookies(), headers()]);
  const locale = resolveLocale(store.get("locale")?.value, requestHeaders.get("accept-language") ?? "");
  const team = (await import(`../../messages/${locale}.json`)).default;
  return { locale, messages: { team } };
});
