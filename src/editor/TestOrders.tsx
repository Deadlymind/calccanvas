"use client";
import { Check, Eye, Plus, Table2, X } from "lucide-react";
import { type CSSProperties, useRef } from "react";
import { flushSync } from "react-dom";
import type { Answers } from "@/engine/config";
import type { Extreme } from "@/engine/extremes";
import { quotes, today } from "@/engine/kit";
import { limits } from "@/engine/project";
import { totalOf } from "@/engine/templates";
import { judge } from "@/engine/trials";
import { t } from "@/i18n";
import { fileName, SendMenu } from "@/kit";
import { TextField } from "@/ui/fields";
import { useLocale } from "@/use-locale";
import { useDesk, useTight } from "./desk";
import { changeTrial, keepTrial, nextTitle, removeTrial } from "./work";
import "./tests.css";

/** The price test: the smallest and the largest order, and kept orders that show what a change does to them. */
export function TestOrders({ onSave }: { onSave: () => void }) {
  const { config, answers, setAnswers, written, extremes, billFile, change } = useDesk();
  const list = useRef<HTMLUListElement>(null);
  const tight = useTight();
  const money = quotes.moneyOf(config.currency, config.locale);
  const lately = new Intl.DateTimeFormat(useLocale(), { day: "numeric", month: "short", timeZone: "UTC" });
  const { trials } = config;
  const shown = (one: Answers) => {
    const fitted = quotes.fit(config, one);
    return config.questions.every(({ key }) => fitted[key] === answers[key]);
  };
  const full = trials.length >= limits.trials;
  const keep = () => {
    const names = trials.map((trial) => trial.name);
    const name = names.includes(t("Order")) ? nextTitle(t("Order"), names) : t("Order");
    // The new receipt waits for its name at once: whoever types right away loses no letter.
    flushSync(() => change((now) => keepTrial(now, name, answers, totalOf(config, answers), today())));
    const input = list.current?.lastElementChild?.querySelector("input");
    input?.focus();
    input?.select();
  };
  const end = (title: string, extreme?: Extreme) => (
    <button
      type="button"
      className="extreme"
      aria-pressed={extreme ? shown(extreme.answers) : false}
      disabled={!extreme}
      title={extremes && !extreme ? t("A formula needs attention first.") : t("Found by trying out many orders")}
      onClick={() => extreme && setAnswers(extreme.answers)}
    >
      <span>{title}</span>
      <strong>{extreme ? money(extreme.total) : extremes ? "?" : "…"}</strong>
    </button>
  );
  return (
    <section className="tests" aria-label={t("Test orders")}>
      <div className="extremes">
        {end(t("Smallest order"), extremes?.lowest)}
        {end(t("Largest order"), extremes?.highest)}
      </div>
      <ul ref={list} className="receipts">
        {trials.map((trial, index) => {
          const { total, difference, lost } = judge(config, trial);
          // Dates come closer, so the same order may cost something else today.
          const then = trial.day !== undefined && !lost && judge(config, trial, today()).total !== total ? trial.day : undefined;
          const named = { name: trial.name };
          const sum = lost ? "?" : money(total);
          const moved = difference ? `${difference > 0n ? "+" : ""}${money(difference)}` : "";
          return (
            // biome-ignore lint/suspicious/noArrayIndexKey: an order has no mark of its own, and its field stays with its place
            <li key={index} className="receipt" data-shown={shown(trial.answers) || undefined}>
              <TextField bare label={t("Name of the order")} value={trial.name} onChange={(name) => change((now) => changeTrial(now, index, { name }), `trial-${index}`)} />
              <button type="button" className="receipt-close" aria-label={t("Remove “{name}”", named)} title={t("Remove")} onClick={() => change((now) => removeTrial(now, index))}>
                <X size={15} aria-hidden="true" />
              </button>
              <button type="button" className="receipt-total" title={t("Show it in the calculator")} onClick={() => setAnswers(trial.answers)}>
                <strong style={{ "--signs": sum.length } as CSSProperties}>{sum}</strong>
                <span className="aloud">{t("Show “{name}” in the calculator", named)}</span>
                <Eye size={16} aria-hidden="true" />
              </button>
              {moved ? (
                <button type="button" className="receipt-change" title={t("Expect the new price from now on")} aria-label={t("“{name}” changed by {amount}. Expect the new price from now on.", { ...named, amount: moved })} style={{ "--signs": moved.length } as CSSProperties} onClick={() => change((now) => changeTrial(now, index, { expected: totalOf(config, quotes.fit(config, trial.answers), trial.day), day: trial.day ?? today() }))}>
                  {moved}
                  <Check size={15} aria-hidden="true" />
                </button>
              ) : (
                <span className="receipt-same">{lost ? t("no price") : then === undefined ? t("as expected") : t("as of {date}", { date: lately.format(then * 86_400_000) })}</span>
              )}
            </li>
          );
        })}
      </ul>
      <div className="order-keys">
        <button type="button" className="key keep-key" data-size="small" disabled={full} title={full ? t("There is room for {count} orders.", { count: limits.trials }) : undefined} onClick={(event) => event.detail < 2 && keep()}>
          <Plus size={18} aria-hidden="true" />
          {t("Keep this order")}
        </button>
        <button type="button" className="key" data-size="small" aria-label={t("Save as CSV")} title={t("Save this estimate as CSV")} onClick={(event) => event.detail < 2 && onSave()}>
          <Table2 size={18} aria-hidden="true" />
          {tight ? "CSV" : t("Save as CSV")}
        </button>
        <SendMenu
          className="key send-key"
          iconSize={18}
          iconOnly={tight}
          like={{ name: fileName(config.title, "csv"), type: "text/csv" }}
          idle={written.quote.faults.length ? t("No price for these answers") : undefined}
          make={() => {
            const file = billFile();
            return file ? [file] : [];
          }}
        />
      </div>
    </section>
  );
}
