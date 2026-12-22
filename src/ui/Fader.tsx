import type { CSSProperties } from "react";
import "./fader.css";

type Props = {
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
  id?: string;
  /** For a fader without a label of its own on the page. */
  label?: string;
  /** The value with its unit, for screen readers. */
  text?: string;
  describedBy?: string;
};
export function Fader({ value, min, max, step = 1, onChange, id, label, text, describedBy }: Props) {
  return (
    <input
      id={id}
      type="range"
      className="fader"
      min={min}
      max={max}
      step={step}
      value={value}
      aria-label={label}
      aria-valuetext={text}
      aria-describedby={describedBy}
      style={{ "--part": (value - min) / (max - min) } as CSSProperties}
      onChange={(event) => onChange(event.currentTarget.valueAsNumber)}
    />
  );
}
