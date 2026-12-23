"use client";
import { type ReactNode, useEffect, useId, useRef } from "react";
import { flushSync } from "react-dom";
import type { Problem } from "@/engine/examine";
import { limits } from "@/engine/project";
import { t } from "@/i18n";
import { closePopup, hangFrom, Popup } from "@/ui/Popup";
import { useLocale } from "@/use-locale";
import { functionList } from "./functions";
import { sayProblem } from "./say";
import "@/ui/fields.css";
import "./formula-field.css";

type Props = {
  label: string;
  bare?: boolean;
  value: string;
  onChange: (value: string) => void;
  problem?: Problem;
  /** Something that counts as it stands, but may well be meant in another way. */
  doubt?: Problem;
  /** Names to put in with a click. */
  names?: { name: string; title: string }[];
  hint?: ReactNode;
};

/** A line of formula. A mistake is underlined where it is and explained in a sentence. */
export function FormulaField({ label, bare = false, value, onChange, problem, doubt, names = [], hint }: Props) {
  useLocale();
  const id = useId();
  const field = useRef<HTMLTextAreaElement>(null);
  const wrong = problem !== undefined;
  useEffect(() => {
    // A warning elsewhere may take room away just now. The mistake and its explanation stay in view of whoever is writing.
    if (wrong && document.activeElement === field.current) field.current?.closest(".formula")?.scrollIntoView({ block: "nearest" });
  }, [wrong]);
  /** Puts a word where the caret is, with the caret `back` letters before its end. */
  const insert = (name: string, back = 0) => {
    const input = field.current;
    const [from, to] = input ? [input.selectionStart, input.selectionEnd] : [value.length, value.length];
    const [before, after] = [value.slice(0, from), value.slice(to)];
    const text = `${before && !/[\s(]$/.test(before) ? " " : ""}${name}${after && !/^[\s),;]/.test(after) ? " " : ""}`;
    flushSync(() => onChange(before + text + after));
    const caret = from + text.trimEnd().length - back;
    input?.focus();
    input?.setSelectionRange(caret, caret);
  };
  // An empty mistake at the very end still needs something to underline.
  const spot = problem ?? doubt;
  const at = spot ? Math.min(spot.at, value.length) : 0;
  const to = spot ? Math.max(at, Math.min(spot.to, value.length)) : 0;
  return (
    <div className="formula" data-wrong={problem?.where} data-doubt={problem ? undefined : doubt?.where}>
      <label htmlFor={id} className={bare ? "aloud" : "field-name"}>
        {label}
      </label>
      <div className="field-box formula-box" dir="ltr" translate="no">
        <div className="formula-marks" aria-hidden="true">
          {spot ? (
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
          maxLength={limits.text}
          spellCheck={false}
          autoCapitalize="none"
          autoComplete="off"
          aria-invalid={problem ? true : undefined}
          aria-describedby={spot || hint ? `${id}-note` : undefined}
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
      ) : doubt ? (
        <p id={`${id}-note`} className="field-doubt" role="status" data-user-content="">
          {sayProblem(doubt)}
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
          <button type="button" className="chip chip-more" popoverTarget={`${id}-functions`} onClick={(event) => hangFrom(event.currentTarget, `${id}-functions`)}>
            {t("Functions")}
          </button>
        </fieldset>
      ) : null}
      {names.length ? (
        <Popup id={`${id}-functions`} label={t("Functions")} focusFirst>
          <ul className="function-list">
            {functionList().map(({ name, example, meaning }) => (
              <li key={name}>
                <button
                  type="button"
                  onClick={() => {
                    closePopup(`${id}-functions`);
                    insert(`${name}()`, 1);
                  }}
                >
                  <strong translate="no" dir="ltr">
                    {example}
                  </strong>
                  <small>{meaning}</small>
                </button>
              </li>
            ))}
          </ul>
        </Popup>
      ) : null}
    </div>
  );
}
