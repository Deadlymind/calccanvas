import { runInNewContext } from "node:vm";
import { afterEach, expect, it } from "vitest";
import { createFormula } from "../engine/formula";
import { quotes } from "../engine/kit";
import { createMath } from "../engine/number";
import { settleTexts } from "../engine/project";
import { createQuote } from "../engine/quote";
import { fromTemplate } from "../engine/templates";
import { setDictionary } from "../i18n";
import { frame, page, snippet } from "./export";

afterEach(() => setDictionary("en", {}));
const castle = settleTexts(fromTemplate("castle"), "en");

it("writes down an engine that needs nothing from outside", () => {
  // Only what every browser has: no imports, no helpers of the bundler.
  const total = runInNewContext(
    `const math = (${createMath})(); const formula = (${createFormula})(math); const quotes = (${createQuote})(math, formula);
     String(quotes.open(config, quotes.begin(config), 20000).quote().total)`,
    { config: castle, Intl, Object, Math, Date, Map, Error, BigInt, Number, String },
  );
  expect(total).toBe(String(quotes.open(castle, quotes.begin(castle), 20000).quote().total));
});

it("puts one script in, and nothing in the texts can end it", () => {
  const nasty = { ...castle, title: "</script><script>alert(1)</script> & “A”", intro: "<!-- --> \u2028", footer: "<img src=x onerror=alert(1)>" };
  for (const markup of [snippet(nasty), page(nasty)]) {
    expect(markup.match(/<script/g)).toHaveLength(1);
    expect(markup.match(/<\/script/g)).toHaveLength(1);
    expect(markup).not.toContain("<img");
  }
  expect(frame(nasty, 700)).toMatch(/^<iframe title="&lt;\/script&gt;[^>]*sandbox="allow-scripts allow-modals allow-forms allow-popups allow-popups-to-escape-sandbox"/);
  expect(frame(nasty, 700).match(/[<>]/g)).toHaveLength(4);
});

it("produces scripts that parse", () => {
  for (const markup of [snippet(castle), page(castle)]) {
    const script = markup.slice(markup.indexOf("<script>") + 8, markup.lastIndexOf("</script>"));
    expect(() => new Function(script)).not.toThrow();
  }
});

it("lays a calculator with its own colours on a mat, but not inside a frame and not on paper", () => {
  const dress = (style: typeof castle.style, sealed: boolean) => /<style>(.*?)@media print(.*?)<\/style>/.exec(page({ ...castle, style }, sealed))?.slice(1) ?? [];
  expect(dress("page", false)[0]).toContain("color-scheme:light dark");
  expect(dress("page", true)[0]).toContain("background:#fff");
  expect(dress("night", false)[0]).toMatch(/color-scheme:dark.*padding:.*background:#090d12/);
  expect(dress("night", true)[0]).not.toMatch(/padding|background/);
  expect(dress("night", false)[1]).toBe("{html{color-scheme:light}body{padding:0;background:none}}");
});

it("speaks the language it was exported in and keeps the test orders at home", () => {
  setDictionary("ar", { "Estimated total": "الإجمالي التقديري" });
  const markup = page(settleTexts(fromTemplate("castle"), "ar"));
  expect(markup).toContain('<html lang="ar" dir="rtl">');
  expect(markup).toContain("الإجمالي التقديري");
  expect(markup).not.toContain("Garden party");
});
