import type { CSSProperties } from "react";
import "./display.css";

/** From the first digit to the last. A number runs from left to right in every script; its currency may stand on either side. */
const number = /\p{Nd}(?:.*\p{Nd})?/u;

/**
 * The green window of the till. Every digit stands in a cell of its own, so
 * the total keeps still while it changes, and only the digits that change move.
 */
export function Display({ label, total, className = "" }: { label: string; total: string; className?: string }) {
  // Marks for the direction of a text would take up a cell without showing anything.
  const text = total.replace(/\p{Cf}/gu, "");
  const found = number.exec(text);
  const digits = [...(found?.[0] ?? "")];
  const [before, after] = found ? [text.slice(0, found.index), text.slice(found.index + found[0].length)] : ["", text];
  return (
    <div className={`display ${className}`}>
      <span className="display-label" aria-hidden="true">
        {label}
      </span>
      <output className="aloud">{`${label}: ${total}`}</output>
      <span className="display-sum" aria-hidden="true" style={{ "--signs": [...text].length } as CSSProperties}>
        {before ? <span className="sign">{before}</span> : null}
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
        {after ? <span className="sign">{after}</span> : null}
      </span>
    </div>
  );
}
