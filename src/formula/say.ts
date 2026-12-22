// Values and mistakes of a formula, in words.
import type { Value } from "@/engine/formula";
import { formula, math } from "@/engine/kit";
import type { Problem } from "@/engine/examine";
import { t } from "@/i18n";

export function sayValue(value: Value | undefined, locale?: string): string {
  if (value === undefined) return "";
  if (value === null) return t("no answer");
  if (typeof value === "boolean") return value ? t("yes") : t("no");
  if (formula.isNumber(value)) return new Intl.NumberFormat(locale, { maximumFractionDigits: 4 }).format(Number(math.plain(value, 8)));
  if ("day" in value) return new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" }).format(value.day * 86_400_000);
  return value.words[value.words.length - 1];
}
export const sayProblem = (problem: Pick<Problem, "text" | "values">): string => t(problem.text, problem.values);

/** A formula with typographic signs: 35 × roundup(children ÷ 12). */
export const pretty = (text: string): string => ({ "*": "×", "/": "÷", "-": "−", "<=": "≤", ">=": "≥", "!=": "≠", "<>": "≠" })[text] ?? text;
