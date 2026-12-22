"use client";
import { useId, useState } from "react";
import { quotes } from "@/engine/kit";
import { t } from "@/i18n";
import { AmountField } from "@/ui/AmountField";
import { Display } from "@/ui/Display";
import { Fader } from "@/ui/Fader";
import { Stairs } from "@/ui/Stairs";
import { useLocale } from "@/use-locale";
import { question, sample } from "./sample";

const shirts = { min: 1, max: 150, way: "volume" as const, rate: 14.5, tiers: [{ from: 25, rate: 11.9 }, { from: 100, rate: 8.4 }] };

/** The two ways to read a volume price, side by side for the same quantity. */
export function Volume() {
  const language = useLocale();
  const id = useId();
  const [pieces, setPieces] = useState(30);
  const totalOf = (above: boolean) => {
    const config = sample(language, { questions: [question("pieces", "number", { ...shirts, above })] });
    return quotes.moneyOf(config.currency, config.locale)(quotes.open(config, { pieces }, 0).quote().total);
  };
  const { currency, locale } = sample(language, {});
  const [whole, above] = [totalOf(false), totalOf(true)];
  const room = Math.max(whole.length, above.length);
  return (
    <div className="bench enamel" data-user-content="">
      <div className="bench-head">
        <label htmlFor={id}>{t("Printed T-shirts")}</label>
        <AmountField bare whole className="lit-number" label={t("{name}, as a number", { name: t("Printed T-shirts") })} value={pieces} min={shirts.min} max={shirts.max} onChange={setPieces} />
      </div>
      <Fader id={id} value={pieces} min={shirts.min} max={shirts.max} onChange={setPieces} />
      <Stairs question={{ ...shirts, step: 1, above: false }} quantity={pieces} currency={currency} locale={locale} />
      <div className="bench-pair">
        <Display label={t("Every piece at the price of its step")} total={whole} room={room} />
        <Display label={t("Only pieces above a step at its price")} total={above} room={room} />
      </div>
    </div>
  );
}
