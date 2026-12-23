"use client";
import { Plus, X } from "lucide-react";
import { useState } from "react";
import { isChoice, isNumber, type Question } from "@/engine/config";
import { type Row, type Rows, rowsOf, writeRows } from "@/engine/examine";
import { FormulaField } from "@/formula/FormulaField";
import { sayProblem } from "@/formula/say";
import { t } from "@/i18n";
import { AmountField } from "@/ui/AmountField";
import { SelectField } from "@/ui/fields";
import { useDesk } from "../desk";

/** The comparisons that make sense for a question, in words. */
const signsOf = ({ kind }: Question): [Row["sign"], string][] =>
  kind === "switch"
    ? [["on", t("is on")], ["off", t("is off")]]
    : kind === "date"
      ? [["weekend", t("is on a weekend")], ["workday", t("is not on a weekend")]]
      : isChoice(kind)
        ? [["=", t("is")], ["!=", t("is not")]]
        : [[">=", t("is at least")], [">", t("is more than")], ["<=", t("is at most")], ["<", t("is less than")], ["=", t("is")], ["!=", t("is not")]];
/** A first condition on this question that is true for some answers and not for others. */
const rowFor = (question: Question): Row => ({
  key: question.key,
  sign: signsOf(question)[0][0],
  value: isNumber(question.kind) ? String(Number((question.min + question.step).toFixed(6))) : isChoice(question.kind) ? question.options[0].key : "",
});

export function Condition({ question, onChange }: { question: Question; onChange: (showIf: string) => void }) {
  const { config, problems, doubts } = useDesk();
  const source = question.showIf;
  // Some formulas are more than rows can say. They stay formulas, also while they are being written.
  const [formula, setFormula] = useState(() => source !== "" && !rowsOf(source, config));
  const others = config.questions.filter((one) => one.key !== question.key);
  const problem = problems.find((one) => one.where === `${question.key}.showIf`);
  if (!source && !formula)
    return (
      <div className="condition">
        <p>{others.length ? t("Every visitor is asked this.") : t("Add a second question first. Then this one can depend on its answer.")}</p>
        {others.length ? (
          <button type="button" className="key" data-size="small" onClick={() => onChange(writeRows({ join: "and", rows: [rowFor(others[0])] }, config))}>
            {t("Ask it only if")}
          </button>
        ) : null}
      </div>
    );
  const rows = rowsOf(source, config);
  const always = (
    <button
      type="button"
      className="link-button"
      onClick={() => {
        setFormula(false);
        onChange("");
      }}
    >
      {t("Always ask it")}
    </button>
  );
  if (formula || !rows)
    return (
      <div className="condition">
        <FormulaField label={t("Ask it only if")} value={source} onChange={onChange} problem={problem} doubt={doubts.find((one) => one.where === `${question.key}.showIf`)} names={others.map((one) => ({ name: one.key, title: one.name }))} />
        <div className="link-row">
          {rows ? (
            <button type="button" className="link-button" onClick={() => setFormula(false)}>
              {t("Show it in words")}
            </button>
          ) : null}
          {always}
        </div>
      </div>
    );
  const write = (next: Rows) => onChange(writeRows(next, config));
  const setRow = (index: number, row: Row) => write({ ...rows, rows: rows.rows.map((one, at) => (at === index ? row : one)) });
  return (
    <div className="condition">
      {rows.rows.length > 1 ? (
        <SelectField
          label={t("Ask it only if")}
          value={rows.join}
          options={[
            ["and", t("all of these are true")],
            ["or", t("one of these is true")],
          ]}
          onChange={(join) => write({ ...rows, join: join === "or" ? "or" : "and" })}
        />
      ) : (
        <p>{t("Ask it only if")}</p>
      )}
      <ul>
        {rows.rows.map((row, index) => {
          const about = config.questions.find((one) => one.key === row.key);
          if (!about) return null;
          return (
            // biome-ignore lint/suspicious/noArrayIndexKey: two conditions may be the same, and only their place tells them apart
            <li key={index} className="condition-row" data-about={isNumber(about.kind) ? "number" : isChoice(about.kind) ? "choice" : undefined}>
              <SelectField bare label={t("Answer")} value={row.key} options={config.questions.filter((one) => one !== question || one === about).map((one) => [one.key, one.name] as const)} onChange={(key) => setRow(index, rowFor(others.find((one) => one.key === key) ?? about))} />
              <button type="button" className="icon-button" aria-label={t("Remove this condition")} title={t("Remove this condition")} onClick={() => (rows.rows.length > 1 ? write({ ...rows, rows: rows.rows.filter((_, at) => at !== index) }) : onChange(""))}>
                <X size={18} aria-hidden="true" />
              </button>
              <SelectField bare label={t("Comparison")} value={row.sign} options={signsOf(about)} onChange={(sign) => setRow(index, { ...row, sign: sign as Row["sign"] })} />
              {isNumber(about.kind) ? <AmountField bare label={t("Number")} value={Number(row.value)} onChange={(value) => setRow(index, { ...row, value: String(value) })} /> : null}
              {isChoice(about.kind) ? <SelectField bare label={t("Option")} value={row.value} options={about.options.map((option) => [option.key, option.name] as const)} onChange={(value) => setRow(index, { ...row, value })} /> : null}
            </li>
          );
        })}
      </ul>
      {problem ? (
        <p className="field-wrong" role="alert" data-wrong={problem.where} tabIndex={-1}>
          {sayProblem(problem)}
        </p>
      ) : null}
      <div className="link-row">
        <button type="button" className="link-button" onClick={() => write({ ...rows, rows: [...rows.rows, rowFor(others.find((one) => !rows.rows.some((row) => row.key === one.key)) ?? others[0])] })}>
          <Plus size={16} aria-hidden="true" />
          {t("Add a condition")}
        </button>
        <button type="button" className="link-button" onClick={() => setFormula(true)}>
          {t("Write a formula")}
        </button>
        {always}
      </div>
    </div>
  );
}
