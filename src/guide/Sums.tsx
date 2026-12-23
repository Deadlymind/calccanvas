"use client";
import { quotes } from "@/engine/kit";
import { t } from "@/i18n";
import { useLocale } from "@/use-locale";
import { wordsOf } from "@/widget/words";
import { question, sample } from "./sample";

/** One estimate with everything on it, and why each line stands where it does. */
export function Sums() {
  const language = useLocale();
  const config = sample(language, {
    fee: 15,
    discount: 10,
    threshold: 100,
    minimum: 150,
    tax: 20,
    deposit: 25,
    questions: [question("chairs", "number", { name: t("Chairs"), max: 500, way: "each", rate: 2.5 })],
    own: [{ key: "sunday", name: t("Sunday surcharge"), rate: 20, formula: "subtotal * rate%" }],
  });
  const words = wordsOf();
  const { items, sums, after, total } = quotes.write(config, { chairs: 40 }, 0, words);
  const why: Record<string, string> = {
    chairs: t("The questions come first, from top to bottom. One that is not asked adds nothing."),
    fee: t("The base fee is on every order."),
    "own-sunday": t("Then your own lines. Each one can use the sum of everything above it, which formulas call “subtotal”."),
    subtotal: t("The sum so far. It never falls below zero. What is taken off beyond that stands on the estimate as “{name}”.", { name: words.floor }),
    discount: t("The discount comes off as soon as the subtotal reaches the amount you set for it."),
    minimum: t("Whatever is still missing to the minimum order is added."),
    tax: t("Tax comes last. When your prices already contain it, the estimate only says how much of it is tax."),
    total: t("Every line is rounded once, to the smallest coin of the currency. That is why the lines always add up."),
    deposit: t("The deposit is a share of the total. It does not change it."),
  };
  return (
    <ol className="sums-paper torn" data-user-content="">
      {[...items, ...sums, { key: "total", name: words.total, detail: undefined, amount: total }, ...after].map((row) => (
        <li key={row.key} data-row={row.key}>
          <span className="sums-name">
            {row.name}
            {row.detail ? <small>{row.detail}</small> : null}
          </span>
          <span className="sums-amount">{row.amount}</span>
          <span className="sums-why">{why[row.key]}</span>
        </li>
      ))}
    </ol>
  );
}
