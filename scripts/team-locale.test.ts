import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveLocale } from "../src/i18n/locale";
import en from "../messages/en.json";
import zh from "../messages/zh.json";
import { createTranslator } from "next-intl";

test("language negotiation respects regional tags, preference, priority, and invalid values", () => {
  assert.equal(resolveLocale(undefined, "en-US,en;q=0.9,zh;q=0.8"), "en");
  assert.equal(resolveLocale(undefined, "zh-Hant-TW,en;q=0.9"), "zh");
  assert.equal(resolveLocale(undefined, "de, zh-CN;q=0.3, en-GB;q=0.8"), "en");
  assert.equal(resolveLocale(undefined, "EN-GB;q=0,zh;q=0.2"), "zh");
  assert.equal(resolveLocale("en", "zh-CN"), "en");
  assert.equal(resolveLocale("zh", "en"), "zh");
  assert.equal(resolveLocale("invalid", "en-CA"), "en");
  assert.equal(resolveLocale(undefined, ""), "zh");
});

function keys(messages: object, prefix = ""): string[] {
  return Object.entries(messages)
    .flatMap(([k, v]) => (typeof v === "string" ? [prefix + k] : keys(v, prefix + k + ".")))
    .sort();
}
test("team translations cover the same keys and all ICU expressions render", () => {
  assert.deepEqual(keys(en), keys(zh));
  for (const [locale, messages] of Object.entries({ en, zh })) {
    const t = createTranslator({
      locale,
      messages,
      onError(e) {
        throw e;
      },
    });
    for (const key of keys(messages)) {
      const value = t(key as Parameters<typeof t>[0], {
        n: 2,
        used: 1,
        limit: 2,
        date: "12/1",
        repo: "org/repo",
        login: "alex",
      });
      assert(value);
      if (locale === "en") assert.doesNotMatch(value, /\p{Script=Han}/u);
    }
    if (locale === "en") {
      assert.equal(t("people", { n: 1 }), "1 person");
      assert.equal(t("days", { n: 7 }), "7 days");
    }
  }
});
