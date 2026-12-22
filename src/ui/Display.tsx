import type { CSSProperties } from "react";
import "./display.css";

/**
 * The green window of the till. Every digit stands in a cell of its own, so
 * the total keeps still while it changes, and only the digits that change move.
 */
export function Display({ label, total, lost = false, className = "" }: { label: string; total: string; lost?: boolean; className?: string }) {
  const signs = [...total];
  return (
    <div className={`display ${className}`}>
      <span className="display-label" aria-hidden="true">
        {label}
      </span>
      <output className="aloud">{`${label}: ${total}`}</output>
      <span className="display-sum" aria-hidden="true" data-lost={lost || undefined} dir="ltr" style={{ "--signs": signs.length } as CSSProperties}>
        {signs.map((sign, index) => {
          const digit = /\p{Nd}/u.test(sign);
          // Counted from the right: the pence stay the pence when the pounds grow.
          return (
            <span key={`${signs.length - index}-${sign}`} className={digit ? "cell" : "sign"}>
              {sign}
            </span>
          );
        })}
      </span>
    </div>
  );
}
