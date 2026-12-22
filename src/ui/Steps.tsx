"use client";
import { Minus, Plus } from "lucide-react";
import { t } from "@/i18n";
import "./steps.css";

type Props = { name: string; value: number; min: number; max: number; onChange: (value: number) => void };
/** A whole number between two keys. */
export function Steps({ name, value, min, max, onChange }: Props) {
  return (
    <fieldset className="steps">
      <legend>{name}</legend>
      <button type="button" className="key round-key" aria-label={t("{name}: one less", { name })} disabled={value <= min} onClick={() => onChange(value - 1)}>
        <Minus size={24} strokeWidth={2.5} aria-hidden="true" />
      </button>
      <output>{value}</output>
      <button type="button" className="key round-key" aria-label={t("{name}: one more", { name })} disabled={value >= max} onClick={() => onChange(value + 1)}>
        <Plus size={24} strokeWidth={2.5} aria-hidden="true" />
      </button>
    </fieldset>
  );
}
