import type { CSSProperties } from "react";
import "./display.css";

/** From the first digit to the last. A number runs from left to right in every script; its currency may stand on either side. */
const number = /\p{Nd}(?:.*\p{Nd})?/u;
/** Marks for the direction of a text take up no room, so they get no cell. */
const seen = (text: string): string => text.replace(/\p{Cf}/gu, "");

/**
 * The green window of the till. Every digit stands in a cell of its own, so
 * the total keeps still while it changes, and only the digits that change move.
 * Displays that are compared get the same `room`, as many signs as the longest
 * of them has, and with it digits of the same size. In a narrow place the
 * `brief` word stands for the label. A screen reader always gets the whole one.
 */
export function Display({ label, brief, total, room = 0, className = "" }: { label: string; brief?: string; total: string; room?: number; className?: string }) {
  const found = number.exec(total);
  const digits = [...seen(found?.[0] ?? "")];
  const [before, after] = found ? [total.slice(0, found.index), total.slice(found.index + found[0].length)] : ["", total];
  return (
    <div className={`display ${className}`}>
      <span className="display-label" aria-hidden="true">
        {label}
      </span>
      {brief ? (
        <span className="display-label" data-brief="" aria-hidden="true">
          {brief}
        </span>
      ) : null}
      <output className="aloud">{`${label}: ${total}`}</output>
      <span className="display-sum" aria-hidden="true" style={{ "--signs": Math.max(room, [...seen(total)].length) } as CSSProperties}>
        {seen(before) ? <span className="sign">{before}</span> : null}
        {digits.length ? (
          <span className="display-number" dir="ltr">
            {digits.map((sign, index) => (
              // Counted from the right: the pence stay the pence when the pounds grow.
              <span key={`${digits.length - index}-${sign}`} className={/\p{Nd}/u.test(sign) ? "cell" : "sign"}>
                {sign}
              </span>
            ))}
          </span>
        ) : null}
        {seen(after) ? <span className="sign">{after}</span> : null}
      </span>
    </div>
  );
}
