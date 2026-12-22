"use client";
import { isChoice, isNumber, kinds, type Question } from "@/engine/config";
import { isName } from "@/engine/names";
import { t } from "@/i18n";
import { AmountField } from "@/ui/AmountField";
import { KeyChoice, SwitchKey, TextField } from "@/ui/fields";
import { KindIcon } from "@/ui/KindIcon";
import { useDesk } from "../desk";
import { KindList } from "../KindList";
import { kindHint, kindTitle } from "../kinds";
import { type Ask, changeKind, changeQuestion, namesOf, rekey } from "../work";
import { Condition } from "./Condition";
import { Options } from "./Options";
import { Price } from "./Price";

/** Everything about the chosen question that cannot be written into the calculator itself. */
export function QuestionPanel() {
  const { work, config, selected, change, add } = useDesk();
  const question = selected === null ? undefined : config.questions[work.ids.indexOf(selected)];
  if (!question || selected === null)
    return (
      <div className="panel-part">
        <h2>{t("Choose a question")}</h2>
        <p>{t("Click one in the calculator to set its price and its limits. Or add a new one at the end.")}</p>
        <KindList onPick={(kind) => add(kind)} />
      </div>
    );
  const edit = (part: Partial<Ask>, label?: string) => change((now) => changeQuestion(now, selected, part), label && `${label}-${selected}`);
  const taken = namesOf(work.draft).filter((name) => name !== question.key);
  return (
    <>
      <div className="panel-part">
        <h2 dir="auto">{question.name || t("Question without a name")}</h2>
        <KeyChoice bare label={t("Kind of question")} className="kind-keys" value={question.kind} options={kinds.map((kind) => ({ value: kind, title: kindTitle(kind), icon: <KindIcon kind={kind} />, bare: true }))} onChange={(kind) => change((now) => changeKind(now, selected, kind))} />
        <p className="kind-line">
          <strong>{kindTitle(question.kind)}</strong> <span>{kindHint(question.kind)}</span>
        </p>
        {isNumber(question.kind) ? <Limits question={question} edit={edit} /> : null}
        {question.kind === "switch" ? (
          <SwitchKey on={question.start === true} onChange={(start) => edit({ start })}>
            {t("It begins switched on")}
          </SwitchKey>
        ) : null}
        {isChoice(question.kind) ? <Options id={selected} question={question} /> : null}
        <TextField label={t("Note below the question")} value={question.help} placeholder={t("None")} onChange={(help) => edit({ help }, "help")} />
      </div>
      <div className="panel-part">
        <h3>{t("What it costs")}</h3>
        <Price question={question} edit={edit} />
      </div>
      <div className="panel-part">
        <h3>{t("When it is asked")}</h3>
        <Condition key={selected} question={question} onChange={(showIf) => edit({ showIf }, "condition")} />
      </div>
      <div className="panel-part">
        <h3>{t("In formulas")}</h3>
        <TextField
          code
          label={t("This question is called")}
          value={question.key}
          check={(text) => (!isName(text) ? t("Use small letters, numbers and _, beginning with a letter.") : taken.includes(text) ? t("Another question already has this name.") : undefined)}
          onChange={(key) => change((now) => rekey(now, selected, key), `key-${selected}`)}
        />
      </div>
    </>
  );
}

function Limits({ question, edit }: { question: Question; edit: (part: Partial<Ask>, label?: string) => void }) {
  const { min, max, step } = question;
  const tidy = (value: number) => Number(value.toFixed(6));
  const room = Math.min(step, max - min);
  // From 2–10 to 20–50, whichever end is written first: what stands in the way makes room, but only once the number is complete.
  const begin = (value: number) => edit(value < max ? { min: value, step: Math.min(step, tidy(max - value)) } : { min: value, max: tidy(value + room) }, "min");
  const end = (value: number) => edit(value > min ? { max: value, step: Math.min(step, tidy(value - min)) } : { max: value, min: tidy(value - room) }, "max");
  return (
    <div className="boxes">
      <AmountField label={t("Minimum")} value={min} min={-1_000_000} max={tidy(1_000_000 - room)} step={step} late={(value) => value > tidy(max - room)} onChange={begin} />
      <AmountField label={t("Maximum")} value={max} min={tidy(room - 1_000_000)} max={1_000_000} step={step} late={(value) => value < tidy(min + room)} onChange={end} />
      <AmountField label={t("Step")} value={step} min={0.001} max={Math.max(0.001, tidy(max - min))} onChange={(value) => edit({ step: value }, "step")} />
      <AmountField label={t("Starting value")} value={Number(question.start)} min={min} max={max} step={step} onChange={(start) => edit({ start }, "start")} />
      <TextField className="wide-box" label={t("Unit")} value={question.unit} placeholder={t("hours, people, km")} onChange={(unit) => edit({ unit }, "unit")} />
    </div>
  );
}
