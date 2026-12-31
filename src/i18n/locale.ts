export const locales = ["zh", "en"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "zh";

export function isLocale(value?: string): value is Locale {
  return value === "zh" || value === "en";
}

export function resolveLocale(saved: string | undefined, accept: string): Locale {
  if (isLocale(saved)) return saved;
  let best: Locale = defaultLocale;
  let weight = 0;
  for (const entry of accept.toLowerCase().split(",")) {
    const [tag, ...params] = entry.trim().split(/\s*;\s*/);
    const lang = tag.split("-")[0];
    if (!isLocale(lang)) continue;
    const param = params.find((item) => item.startsWith("q="));
    const quality = param ? Number(param.slice(2)) : 1;
    if (quality > weight && quality <= 1) {
      weight = quality;
      best = lang;
    }
  }
  return best;
}
