"use client";
import { Plus, X } from "lucide-react";
import { isNumber, type Kind, type Question, type Way } from "@/engine/config";
import { quotes, today } from "@/engine/kit";
import { limits } from "@/engine/project";
import { t } from "@/i18n";
import { AmountField } from "@/ui/AmountField";
import { signOf } from "@/ui/amount";
import { KeyChoice, SwitchKey } from "@/ui/fields";
import { Stairs } from "@/ui/Stairs";
import { useDesk } from "../desk";
import type { Ask } from "../work";
import { FormulaEditor } from "./FormulaEditor";

const waysOf = (kind: Kind): Way[] => (kind === "date" ? ["none", "formula"] : isNumber(kind) ? ["none", "each", "volume", "formula"] : ["none", "each", "formula"]);
const titleOf = (way: Way, kind: Kind): string => (way === "none" ? t("No price") : way === "volume" ? t("Volume") : way === "formula" ? t("Formula") : isNumber(kind) ? t("For each") : kind === "switch" ? t("Fixed") : t("By option"));

/** What to begin with when somebody chooses another way: always something that works. */
function begin(question: Question, way: Way): Partial<Ask> {
  if (way === "formula" && !question.formula.trim()) return { way, formula: isNumber(question.kind) ? `rate * ${question.key}` : question.kind === "date" ? `if(weekend(${question.key}), rate, 0)` : "rate" };
  if (way !== "volume" || question.tiers.length) return { way };
  const { min, max, step, rate } = question;
  const at = (part: number) => quotes.settle(question, min + Math.max(step, (max - min) * part)) as number;
  const less = (part: number) => Number((rate * part).toFixed(2));
  return { way, tiers: [{ from: at(0.25), rate: less(0.9) }, { from: at(0.5), rate: less(0.8) }].filter((tier, index, all) => !index || tier.from > all[0].from) };
}

export function Price({ question, edit }: { question: Question; edit: (part: Partial<Ask>, label?: string) => void }) {
  const { config, answers, written } = useDesk();
  const sign = signOf(config.currency, config.locale);
  const { kind, way } = question;
  const rate = quotes.open(config, answers, today()).rateOf(question);
  const line = written.quote.lines.find((one) => one.from === "question" && one.key === question.key);
  return (
    <div className="price">
      <KeyChoice bare label={t("How the price is worked out")} value={way} options={waysOf(kind).map((value) => ({ value, title: titleOf(value, kind) }))} onChange={(next) => edit(begin(question, next))} />
      {way === "each" && kind !== "list" && kind !== "pictures" ? <AmountField label={kind === "switch" ? t("Price when it is on") : t("Price for each")} value={question.rate} {...sign} onChange={(value) => edit({ rate: value }, "rate")} /> : null}
      {way === "each" && (kind === "list" || kind === "pictures") ? <p className="field-hint">{t("The chosen option adds its own price.")}</p> : null}
      {way === "volume" ? <Volume question={question} edit={edit} /> : null}
      {way === "formula" ? (
        <>
          {isNumber(kind) || kind === "switch" || kind === "date" ? <AmountField label={t("Rate")} value={question.rate} onChange={(value) => edit({ rate: value }, "rate")} hint={t("The number that “rate” stands for in the formula.")} /> : <p className="field-hint">{t("In the formula, “rate” is the price of the chosen option.")}</p>}
          <FormulaEditor where={`${question.key}.formula`} value={question.formula} onChange={(formula) => edit({ formula }, "formula")} rate={rate} result={line && (line.lost ? "?" : quotes.moneyOf(config.currency, config.locale)(line.amount))} />
        </>
      ) : null}
    </div>
  );
}

/** Prices that fall when somebody takes more, as stairs and as a table. */
function Volume({ question, edit }: { question: Question; edit: (part: Partial<Ask>, label?: string) => void }) {
  const { config, answers } = useDesk();
  const sign = signOf(config.currency, config.locale);
  const tiers = [...question.tiers].sort((a, b) => a.from - b.from);
  const steps = [{ from: question.min, rate: question.rate }, ...tiers];
  const setTier = (from: number, part: Partial<Question["tiers"][number]>, label: string) => edit({ tiers: tiers.map((tier) => (tier.from === from ? { ...tier, ...part } : tier)) }, label);
  const add = () => {
    const last = steps[steps.length - 1];
    const from = Math.min(question.max, last.from + Math.max(question.step, Math.round((question.max - last.from) / 2)));
    edit({ tiers: [...tiers, { from, rate: Number((last.rate * 0.9).toFixed(2)) }] });
  };
  return (
    <div className="volume">
      <Stairs question={question} quantity={Number(answers[question.key])} currency={config.currency} locale={config.locale} />
      <AmountField label={t("Price for each, to begin with")} value={question.rate} {...sign} onChange={(value) => edit({ rate: value }, "rate")} />
      <ul>
        {tiers.map((tier, index) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: the amount that a step begins at changes while it is written
          <li key={index} className="tier">
            <AmountField label={question.above ? t("Above a quantity of") : t("From a quantity of")} value={tier.from} min={Number(((tiers[index - 1]?.from ?? question.min) + question.step).toFixed(6))} max={tiers[index + 1] ? Number((tiers[index + 1].from - question.step).toFixed(6)) : question.max} step={question.step} onChange={(from) => setTier(tier.from, { from }, `tier-${index}`)} />
            <AmountField label={t("Price for each")} value={tier.rate} {...sign} onChange={(rate) => setTier(tier.from, { rate }, `tier-rate-${index}`)} />
            <button type="button" className="icon-button" aria-label={question.above ? t("Remove the step above {quantity}", { quantity: tier.from }) : t("Remove the step from {quantity}", { quantity: tier.from })} title={t("Remove")} onClick={() => edit({ tiers: tiers.filter((one) => one !== tier) })}>
              <X size={17} aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
      {tiers.length < limits.tiers && steps[steps.length - 1].from < question.max ? (
        <button type="button" className="link-button" onClick={add}>
          <Plus size={16} aria-hidden="true" />
          {t("Add a step")}
        </button>
      ) : null}
      <SwitchKey on={question.above} onChange={(above) => edit({ above })}>
        {t("Only pieces above a step get its price")}
      </SwitchKey>
    </div>
  );
}
