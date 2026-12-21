"use client";
import { t } from "@/i18n";
import { useLocale } from "@/use-locale";
import { example, materialize } from "../tool/model";
import { product } from "./product";
import "./calculator-example.css";

export function CalculatorExample() {
  const lang = useLocale();
  if (lang === "en") {
    return (
      <img
        src="/example.jpg"
        alt={product.headline}
        width="1024"
        height="620"
        fetchPriority="high"
      />
    );
  }
  // The English screenshot contains baked-in labels. Draw the same example
  // from the editable template so text can wrap and follow the reading order.
  const c = materialize(example("Photography"), lang);
  const money = new Intl.NumberFormat(c.locale, {
    style: "currency",
    currency: c.currency,
  });
  const amounts = c.items.map((item) =>
    item.kind === "select"
      ? item.choices[item.amount].price
      : item.amount * item.rate,
  );
  const subtotal = amounts.reduce((sum, n) => sum + n, c.fee);
  const discount = subtotal >= c.threshold ? c.discount : 0;
  const total = subtotal * (1 - discount / 100) * (1 + c.tax / 100);
  return (
    <div className="cc-example" role="img" aria-label={t(product.headline)} translate="no">
      <strong>{c.title}</strong>
      <span>{c.intro}</span>
      {c.items.map((item, index) => (
        <div key={item.name}>
          <span>{item.name}</span>
          <bdi>{money.format(amounts[index])}</bdi>
          {item.kind === "slider" && (
            <i>
              <i style={{ width: `${100 * (item.amount - item.min) / (item.max - item.min)}%` }} />
            </i>
          )}
          {item.kind === "select" && <small>{item.choices[item.amount].name}</small>}
        </div>
      ))}
      <div>
        <span>{t("Base fee")}</span>
        <bdi>{money.format(c.fee)}</bdi>
      </div>
      <div>
        <span>{t("Estimated total")}</span>
        <bdi>{money.format(total)}</bdi>
      </div>
    </div>
  );
}
