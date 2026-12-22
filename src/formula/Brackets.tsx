"use client";
import type { CSSProperties } from "react";
import type { Answers, Config } from "@/engine/config";
import { layOpen } from "@/engine/examine";
import type { Node, Value } from "@/engine/formula";
import { quotes, today } from "@/engine/kit";
import type { Num } from "@/engine/number";
import { t } from "@/i18n";
import { pretty, sayValue } from "./say";
import "./brackets.css";

type Props = { source: string; config: Config; answers: Answers; rate?: Num; subtotal?: bigint; result?: string };

/**
 * A formula laid open: every name with its value below it, and a bracket for
 * every step with what it comes to. Parts that were not needed stay dim.
 */
export function Brackets({ source, config, answers, rate, subtotal, result }: Props) {
  const values = new Map<Node, Value>();
  let parsed: ReturnType<typeof quotes.parsed>;
  try {
    parsed = quotes.parsed(source);
    quotes.open(config, answers, today()).trace(source, { rate, subtotal }, (node, value) => values.set(node, value));
  } catch {
    // The field next to it says what is wrong.
    return null;
  }
  const tokens = parsed.tokens.filter((token) => token.kind !== "end");
  const spans = layOpen(parsed, values);
  const deepest = Math.max(0, ...spans.map((span) => span.level));
  const names = new Map(spans.filter((span) => span.level === 0).map((span) => [span.from, span]));
  const spoken = spans.filter((span) => span.level > 0 && span.value !== undefined).sort((a, b) => a.level - b.level);
  return (
    <div className="brackets" translate="no" style={{ "--signs": Math.max(18, source.length) } as CSSProperties}>
      <div className="brackets-grid" dir="ltr" aria-hidden="true" style={{ gridTemplateColumns: `repeat(${tokens.length}, auto)` }}>
        {tokens.map((token, index) => {
          const name = names.get(index);
          const spaced = token.kind === "sign" && /^([-+*/=<>]|!=|<=|>=|and|or|not)$/.test(token.text) && index > 0;
          return (
            <span key={`${token.at}-${token.text}`} className="token" data-kind={name ? "answer" : token.kind} data-spaced={spaced || undefined} data-list={/^[,;]$/.test(token.text) || undefined} data-idle={(name && name.value === undefined) || undefined} style={{ gridColumn: index + 1 }}>
              {token.kind === "text" ? source.slice(token.at, token.to) : pretty(token.text)}
            </span>
          );
        })}
        {spans.map((span) => {
          const text = span.level === deepest && result ? result : sayValue(span.value, config.locale);
          return (
            <span
              key={`${span.from}-${span.to}-${span.level}`}
              className="bracket"
              data-level={span.level === 0 ? "answer" : span.level === deepest ? "result" : "step"}
              data-idle={span.value === undefined || undefined}
              style={{ gridColumn: `${span.from + 1} / ${span.to + 2}`, gridRow: span.level + 2, "--late": span.level } as CSSProperties}
            >
              <span key={text} className="bracket-value">
                {text || " "}
              </span>
            </span>
          );
        })}
      </div>
      <p className="aloud">{spoken.map((span) => `${source.slice(tokens[span.from].at, tokens[span.to].to)} = ${sayValue(span.value, config.locale)}`).join("; ") || t("The formula gives {value}.", { value: result ?? "" })}</p>
    </div>
  );
}
