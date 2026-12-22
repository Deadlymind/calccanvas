"use client";
import { type KeyboardEvent, useId, useState } from "react";
import { t } from "@/i18n";
import { useLocale } from "@/use-locale";
import { readAmount, writeAmount } from "./amount";
import "./fields.css";

type Props = {
  label: string;
  value: number;
  onChange: (value: number) => void;
  /** Signs around the number, such as £ or %. */
  before?: string;
  after?: string;
  /** How many decimals a broken amount has at least. */
  digits?: number;
  min?: number;
  max?: number;
  whole?: boolean;
  /** What one press of an arrow key adds. */
  step?: number;
  /** Shows the label only to screen readers. */
  bare?: boolean;
  hint?: string;
  /** Numbers that only count once the field is left, because something else has to make way for them. */
  late?: (value: number) => boolean;
  className?: string;
};

/** A price or a number. What is typed counts as soon as it makes sense, and says why when it does not. */
export function AmountField({ label, value, onChange, before, after, digits, min = -1_000_000_000, max = 1_000_000_000, whole = false, step = 1, bare = false, hint, late, className = "" }: Props) {
  useLocale();
  const id = useId();
  const [typed, setTyped] = useState<string | null>(null);
  const fits = (number: number | undefined): number is number => number !== undefined && number >= min && number <= max && (!whole || Number.isInteger(number));
  const wrong = typed !== null && !fits(readAmount(typed));
  const change = (text: string) => {
    setTyped(text);
    const number = readAmount(text);
    if (fits(number) && number !== value && !late?.(number)) onChange(number);
  };
  /** Somebody has finished typing. A number beyond the limits becomes the nearest one that is allowed. */
  const finish = () => {
    const number = typed === null ? undefined : readAmount(typed);
    setTyped(null);
    // A number that fits already counts.
    if (number === undefined || (fits(number) && !late?.(number))) return;
    const nearest = Number(Math.min(max, Math.max(min, whole ? Math.round(number) : number)).toFixed(6));
    if (nearest !== value) onChange(nearest);
  };
  const press = (event: KeyboardEvent) => {
    // After an undo the field shows what is true again, not what was typed.
    if ((event.ctrlKey || event.metaKey) && /^[zy]$/i.test(event.key)) setTyped(null);
    if (event.key === "Enter") finish();
    const way = { ArrowUp: 1, ArrowDown: -1 }[event.key];
    if (!way || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    const next = Math.min(max, Math.max(min, Number((value + way * step * (event.shiftKey ? 10 : 1)).toFixed(6))));
    setTyped(null);
    if (next !== value && !late?.(next)) onChange(next);
  };
  const plain = (number: number) => number.toLocaleString(undefined, { maximumFractionDigits: 6 });
  return (
    <div className={`amount ${className}`} data-wrong={wrong || undefined}>
      <label htmlFor={id} className={bare ? "aloud" : "field-name"}>
        {label}
      </label>
      <span className="field-box">
        {before ? <span aria-hidden="true">{before}</span> : null}
        <input
          id={id}
          inputMode={min < 0 ? "text" : "decimal"}
          autoComplete="off"
          dir="ltr"
          value={typed ?? writeAmount(value, digits)}
          aria-invalid={wrong || undefined}
          aria-describedby={wrong || hint ? `${id}-hint` : undefined}
          onChange={(event) => change(event.currentTarget.value)}
          onFocus={(event) => event.currentTarget.select()}
          onBlur={finish}
          onKeyDown={press}
        />
        {after ? <span aria-hidden="true">{after}</span> : null}
      </span>
      {wrong || hint ? (
        <p id={`${id}-hint`} className={wrong ? "field-wrong" : "field-hint"} role={wrong ? "alert" : undefined}>
          {wrong ? (whole ? t("Use a whole number from {low} to {high}.", { low: plain(min), high: plain(max) }) : t("Use a number from {low} to {high}.", { low: plain(min), high: plain(max) })) : hint}
        </p>
      ) : null}
    </div>
  );
}
