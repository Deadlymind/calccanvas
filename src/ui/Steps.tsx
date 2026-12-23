"use client";
import { Minus, Plus } from "lucide-react";
import { t } from "@/i18n";
import "./steps.css";

/** The key beside a number. At the last number it rests, but whoever uses the keyboard keeps the place. */
export function StepKey({ name, more = false, ends, onPress }: { name: string; more?: boolean; ends: boolean; onPress: () => void }) {
  const Sign = more ? Plus : Minus;
  return (
    <button type="button" className="key round-key" aria-label={more ? t("{name}: one more", { name }) : t("{name}: one less", { name })} aria-disabled={ends || undefined} onClick={ends ? undefined : onPress}>
      <Sign size={24} strokeWidth={2.5} aria-hidden="true" />
    </button>
  );
}

type Props = { name: string; value: number; min: number; max: number; onChange: (value: number) => void };
/** A whole number between two keys. */
export function Steps({ name, value, min, max, onChange }: Props) {
  return (
    <fieldset className="steps">
      <legend>{name}</legend>
      <div className="steps-keys">
        <StepKey name={name} ends={value <= min} onPress={() => onChange(value - 1)} />
        <output>{value}</output>
        <StepKey name={name} more ends={value >= max} onPress={() => onChange(value + 1)} />
      </div>
    </fieldset>
  );
}
