"use client";
import { type ReactNode, useId, useRef } from "react";
import type { Problem } from "@/engine/examine";
import { t } from "@/i18n";
import { useLocale } from "@/use-locale";
import { sayProblem } from "./say";
import "./formula-field.css";

type Props = {
  label: string;
  bare?: boolean;
  value: string;
  onChange: (value: string) => void;
  problem?: Problem;
  /** Names to put in with a click. */
  names?: { name: string; title: string }[];
  hint?: ReactNode;
};

/** A line of formula. A mistake is underlined where it is and explained in a sentence. */
export function FormulaField({ label, bare = false, value, onChange, problem, names = [], hint }: Props) {
  useLocale();
  const id = useId();
  const field = useRef<HTMLTextAreaElement>(null);
  const insert = (name: string) => {
    const input = field.current;
    const [from, to] = input ? [input.selectionStart, input.selectionEnd] : [value.length, value.length];
    const [before, after] = [value.slice(0, from), value.slice(to)];
    const text = `${before && !/[\s(]$/.test(before) ? " " : ""}${name}${after && !/^[\s),;]/.test(after) ? " " : ""}`;
    onChange(before + text + after);
    requestAnimationFrame(() => {
      input?.focus();
      input?.setSelectionRange(from + text.length, from + text.length);
    });
  };
  // An empty mistake at the very end still needs something to underline.
  const at = problem ? Math.min(problem.at, value.length) : 0;
  const to = problem ? Math.max(at, Math.min(problem.to, value.length)) : 0;
  return (
    <div className="formula" data-wrong={problem ? "" : undefined}>
      <label htmlFor={id} className={bare ? "aloud" : "field-name"}>
        {label}
      </label>
      <div className="formula-box" dir="ltr" translate="no">
        <div className="formula-marks" aria-hidden="true">
          {problem ? (
            <>
              {value.slice(0, at)}
              <mark>{value.slice(at, to) || " "}</mark>
              {value.slice(to)}
            </>
          ) : (
            value
          )}{" "}
        </div>
        <textarea
          ref={field}
          id={id}
          rows={1}
          value={value}
          spellCheck={false}
          autoCapitalize="none"
          autoComplete="off"
          aria-invalid={problem ? true : undefined}
          aria-describedby={problem || hint ? `${id}-note` : undefined}
          onChange={(event) => onChange(event.currentTarget.value.replace(/\s*\n\s*/g, " "))}
          onKeyDown={(event) => {
            if (event.key === "Enter") event.preventDefault();
          }}
        />
      </div>
      {problem ? (
        <p id={`${id}-note`} className="field-wrong" role="alert" data-user-content="">
          {sayProblem(problem)}
        </p>
      ) : hint ? (
        <p id={`${id}-note`} className="field-hint">
          {hint}
        </p>
      ) : null}
      {names.length ? (
        <fieldset className="chips">
          <legend className="aloud">{t("Put an answer into the formula")}</legend>
          {names.map(({ name, title }) => (
            <button key={name} type="button" className="chip" translate="no" title={title} onClick={() => insert(name)}>
              {name}
            </button>
          ))}
        </fieldset>
      ) : null}
    </div>
  );
}
