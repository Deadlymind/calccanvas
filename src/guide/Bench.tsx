"use client";
import { useId, useMemo, useState } from "react";
import { doubt, examine, faultsOf } from "@/engine/examine";
import { quotes, today } from "@/engine/kit";
import { Brackets } from "@/formula/Brackets";
import { FormulaField } from "@/formula/FormulaField";
import { functionList } from "@/formula/functions";
import { sayValue } from "@/formula/say";
import { t } from "@/i18n";
import { AmountField } from "@/ui/AmountField";
import { Fader } from "@/ui/Fader";
import { Steps } from "@/ui/Steps";
import { useDrawn } from "@/ui/useDrawn";
import { useLocale } from "@/use-locale";
import { question, sample } from "./sample";

/** A Saturday three or four weeks away. Day 0 was a Thursday. */
const saturday = (day: number): string => new Date((day + 21 + ((9 - (day % 7)) % 7)) * 86_400_000).toISOString().slice(0, 10);

/** Every function at work on the same three answers, and a formula to write oneself. */
export function Bench() {
  const language = useLocale();
  const id = useId();
  const drawn = useDrawn();
  const [hours, setHours] = useState(9);
  const [guests, setGuests] = useState(14);
  const [picked, setPicked] = useState<string | null>(null);
  const [source, setSource] = useState("guests * 4.5 + if(hours > 8, 50, 0)");
  // The markup from the server cannot know what day it is where it will be read.
  const day = drawn ? today() : 0;
  const date = picked ?? (drawn ? saturday(day) : "");
  const config = useMemo(
    () =>
      sample(language, {
        questions: [question("hours", "slider", { name: t("Hours"), max: 12, way: "each", rate: 12.5 }), question("guests", "stepper", { name: t("Guests"), max: 60 }), question("date", "date", { name: t("Date"), start: "" })],
        own: [{ key: "yours", name: "", rate: 0, formula: source }],
      }),
    [language, source],
  );
  const answers = { hours, guests, date };
  const books = quotes.open(config, answers, day);
  const { lines, faults } = books.quote();
  const use = { where: "yours.own", source, wants: "amount", rate: false, subtotal: false } as const;
  const problem = examine(use, config) ?? faultsOf(faults)[0];
  const amount = lines.find((line) => line.from === "own")?.amount ?? 0n;
  return (
    <div className="bench enamel" data-user-content="">
      <div className="bench-answers">
        <div className="bench-hours">
          <div className="bench-head">
            <label htmlFor={id}>{t("Hours")}</label>
            <AmountField bare whole className="lit-number" label={t("{name}, as a number", { name: t("Hours") })} value={hours} min={1} max={12} onChange={setHours} />
          </div>
          <Fader id={id} value={hours} min={1} max={12} onChange={setHours} />
        </div>
        <Steps name={t("Guests")} value={guests} min={1} max={60} onChange={setGuests} />
        <label className="bench-date">
          <span>{t("Date")}</span>
          <span className="field-box">
            <input type="date" value={date} onChange={(event) => setPicked(event.currentTarget.value)} />
          </span>
        </label>
      </div>
      <ul className="bench-functions">
        {functionList().map(({ name, example, meaning }) => {
          const value = sayValue(books.trace(example, {}, () => undefined), config.locale);
          return (
            <li key={name}>
              <code translate="no" dir="ltr">
                {example}
              </code>
              <span>{meaning}</span>
              <output key={value}>{value}</output>
            </li>
          );
        })}
      </ul>
      <div className="bench-own">
        <FormulaField label={t("Write one yourself")} value={source} onChange={setSource} problem={problem} doubt={doubt(use, config)} names={config.questions.map(({ key, name }) => ({ name: key, title: name }))} />
        <div className="bench-view">{problem ? null : <Brackets source={source} config={config} answers={answers} result={quotes.moneyOf(config.currency, config.locale)(amount)} />}</div>
      </div>
    </div>
  );
}
