import type { CSSProperties } from "react";
import type { Question } from "@/engine/config";
import { math, quotes } from "@/engine/kit";
import "./stairs.css";

type Props = { question: Pick<Question, "min" | "step" | "rate" | "tiers" | "above">; quantity: number; currency: string; locale?: string };
/** Volume prices as the stairs they are. The step in use is lit, or all of them up to there when each has its own price. */
export function Stairs({ question, quantity, currency, locale }: Props) {
  const { min, step: size, above } = question;
  // "Only pieces above 50" begins with the 51st.
  const steps = [{ from: min, rate: question.rate }, ...[...question.tiers].sort((a, b) => a.from - b.from).map(({ from, rate }) => ({ from: above ? Number((from + size).toFixed(6)) : from, rate }))];
  const price = quotes.priceOf(currency, locale);
  const count = new Intl.NumberFormat(locale, { maximumFractionDigits: 3 });
  const now = steps.findLastIndex((step) => step.from <= quantity);
  const highest = Math.max(...steps.map((step) => step.rate), 0.01);
  return (
    <div className="stairs" aria-hidden="true" dir="ltr">
      {steps.map((step, index) => (
        <span key={step.from} data-now={(above ? index <= now : index === now) || undefined} style={{ "--height": Math.max(0.12, step.rate / highest) } as CSSProperties}>
          <strong>{price(math.from(step.rate))}</strong>
          <small>{index < steps.length - 1 ? `${count.format(step.from)}–${count.format(Number((steps[index + 1].from - size).toFixed(6)))}` : `${count.format(step.from)}+`}</small>
        </span>
      ))}
    </div>
  );
}
