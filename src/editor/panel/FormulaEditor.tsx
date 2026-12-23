"use client";
import type { Num } from "@/engine/number";
import { Brackets } from "@/formula/Brackets";
import { FormulaField } from "@/formula/FormulaField";
import { t } from "@/i18n";
import { useDesk } from "../desk";

type Props = {
  /** Where the formula stands, as its problems name it. */
  where: string;
  value: string;
  onChange: (value: string) => void;
  rate: Num;
  /** What the lines above come to, for a line of one's own. */
  subtotal?: bigint;
  result?: string;
};
/** A formula with everything that helps to write it, and the values that run through it. */
export function FormulaEditor({ where, value, onChange, rate, subtotal, result }: Props) {
  const { config, answers, problems, doubts } = useDesk();
  const here = (one: { where: string }) => one.where === where;
  const problem = problems.find(here);
  const names = [
    { name: "rate", title: t("The rate above") },
    ...(subtotal === undefined ? [] : [{ name: "subtotal", title: t("Everything above this line") }]),
    ...config.questions.map((question) => ({ name: question.key, title: question.name })),
  ];
  return (
    <div className="formula-editor">
      <FormulaField label={t("Formula")} value={value} onChange={onChange} problem={problem} doubt={doubts.find(here)} names={names} />
      {problem ? null : <Brackets source={value} config={config} answers={answers} rate={rate} subtotal={subtotal} result={result} />}
    </div>
  );
}
