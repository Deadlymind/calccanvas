"use client";
import { Minus, Plus } from "lucide-react";
import { useState } from "react";
import type { Config } from "@/engine/config";
import { examine } from "@/engine/examine";
import { math, quotes, today } from "@/engine/kit";
import { templates } from "@/engine/templates";
import { Brackets } from "@/formula/Brackets";
import { FormulaField } from "@/formula/FormulaField";
import { t } from "@/i18n";
import { useLocale } from "@/use-locale";
import { useShop } from "./shop";
import "./rules.css";

type RuleId = "helpers" | "surcharge" | "hours" | "popcorn";
const own = (id: RuleId) => id === "helpers" || id === "surcharge";
const ruleOf = (config: Config, id: RuleId) => {
  const line = own(id) ? config.own.find((one) => one.key === id) : config.questions.find((one) => one.key === id);
  if (!line) throw new Error(`The sample has no rule called ${id}.`);
  return line;
};

/** Real rules of the sample, each with the answers it depends on. */
const rules: { id: RuleId; says: string; inputs: string[] }[] = [
  { id: "helpers", says: "One helper for every 12 children, and a started dozen counts as a full one.", inputs: ["children"] },
  { id: "surcharge", says: "On weekends a share of everything above this line comes on top.", inputs: ["weekend"] },
  { id: "hours", says: "Three hours are included. Only what goes beyond them is charged.", inputs: ["hours"] },
  { id: "popcorn", says: "A price for the machine and a small one for each child.", inputs: ["children", "popcorn"] },
];

function Inputs({ keys }: { keys: string[] }) {
  const { config, answers, answer } = useShop();
  return keys.map((key) => {
    const question = config.questions.find((one) => one.key === key);
    if (!question) return null;
    if (question.kind === "switch") {
      const on = answers[key] === true;
      return (
        <button key={key} type="button" role="switch" aria-checked={on} className="key rule-switch" onClick={() => answer(key, !on)}>
          <span className="lamp" aria-hidden="true" />
          {question.name}
        </button>
      );
    }
    const value = Number(answers[key]);
    return (
      <fieldset key={key} className="rule-steps">
        <legend>{question.name}</legend>
        <button type="button" className="key round-key" aria-label={t("{name}: one less", { name: question.name })} disabled={value <= question.min} onClick={() => answer(key, value - 1)}>
          <Minus size={24} strokeWidth={2.5} aria-hidden="true" />
        </button>
        <output>{value}</output>
        <button type="button" className="key round-key" aria-label={t("{name}: one more", { name: question.name })} disabled={value >= question.max} onClick={() => answer(key, value + 1)}>
          <Plus size={24} strokeWidth={2.5} aria-hidden="true" />
        </button>
      </fieldset>
    );
  });
}

/** The arithmetic behind the till: readable, live and open to changes. */
export function Rules() {
  useLocale();
  const { config, answers, setDraft } = useShop();
  const [open, setOpen] = useState<RuleId>("helpers");
  const rule = rules.find((one) => one.id === open) ?? rules[0];
  const { formula: source, rate } = ruleOf(config, open);
  const original = ruleOf(templates.castle.config, open).formula;
  const problem = examine({ where: open, source, wants: "amount", rate: true, subtotal: own(open) }, config);
  const books = quotes.open(config, answers, today());
  const lines = books.quote().lines;
  // A line of one's own sees the sum of everything above it.
  const at = lines.findIndex((line) => line.from === "own" && line.key === open);
  const subtotal = own(open) ? lines.slice(0, at).reduce((sum, line) => sum + line.amount, 0n) : undefined;
  const amount = lines.find((line) => line.key === open)?.amount;
  const write = (formula: string) =>
    setDraft((before) => ({
      ...before,
      own: before.own.map((one) => (one.key === open ? { ...one, formula } : one)),
      questions: before.questions.map((one) => (one.key === open ? { ...one, formula } : one)),
    }));
  return (
    <section className="rules enamel">
      <div className="wide">
        <h2>Rules you can read, line by line</h2>
        <p className="rules-lead">A price can be a plain number or a short formula. Change an answer and watch the values run through it. Then change the formula: the till above counts along.</p>
        <div className="rules-desk" data-user-content="">
          <div className="rules-tabs" role="tablist" aria-label={t("Rules")}>
            {rules.map(({ id }) => (
              <button key={id} type="button" role="tab" id={`rule-${id}`} aria-selected={id === open} aria-controls="rule-panel" className="rules-tab" onClick={() => setOpen(id)}>
                {ruleOf(config, id).name}
              </button>
            ))}
          </div>
          <div role="tabpanel" id="rule-panel" aria-labelledby={`rule-${open}`} className="rules-panel">
            <p className="rules-says">
              {source === original ? (
                t(rule.says)
              ) : (
                <button type="button" className="rules-back" onClick={() => write(original)}>
                  {t("Put the original rule back")}
                </button>
              )}
            </p>
            <div className="rules-view">
              {problem ? (
                <p className="rules-stop">{t("The till waits until the formula makes sense again.")}</p>
              ) : (
                <Brackets source={source} config={config} answers={answers} rate={math.from(rate)} subtotal={subtotal} result={amount === undefined ? undefined : quotes.moneyOf(config.currency, config.locale)(amount)} />
              )}
            </div>
            <div className="rules-controls">
              <div className="rules-inputs">
                <Inputs keys={rule.inputs} />
              </div>
              <FormulaField label={t("Write it your way")} value={source} onChange={write} problem={problem} />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
