"use client";
import { ChevronDown } from "lucide-react";
import { type ReactNode, useId, useState } from "react";
import { limits } from "@/engine/project";
import "./fields.css";

type TextProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** Says why a text cannot be used. Such a text stays in the field and goes no further. */
  check?: (text: string) => string | undefined;
  /** A mistake that is only pointed out once the field is left. */
  wrong?: string;
  hint?: ReactNode;
  bare?: boolean;
  type?: "text" | "email" | "url";
  placeholder?: string;
  className?: string;
  /** Always written from left to right: addresses and names for formulas. */
  code?: boolean;
};

export function TextField({ label, value, onChange, check, wrong, hint, bare = false, type = "text", placeholder, className = "", code = false }: TextProps) {
  const id = useId();
  const [typed, setTyped] = useState<string | null>(null);
  const [writing, setWriting] = useState(false);
  const mistake = typed === null ? (writing ? undefined : wrong) : check?.(typed);
  return (
    <div className={`text-field ${className}`} data-wrong={mistake ? "" : undefined}>
      <label htmlFor={id} className={bare ? "aloud" : "field-name"}>
        {label}
      </label>
      <span className="field-box">
        <input
          id={id}
          type={type}
          value={typed ?? value}
          maxLength={limits.text}
          placeholder={placeholder}
          dir={code ? "ltr" : "auto"}
          autoComplete="off"
          autoCapitalize={code ? "none" : undefined}
          spellCheck={code ? false : undefined}
          aria-invalid={mistake ? true : undefined}
          aria-describedby={mistake || hint ? `${id}-hint` : undefined}
          onFocus={() => setWriting(true)}
          onBlur={() => {
            setTyped(null);
            setWriting(false);
          }}
          onKeyDown={(event) => {
            if ((event.ctrlKey || event.metaKey) && /^[zy]$/i.test(event.key)) setTyped(null);
          }}
          onChange={(event) => {
            const text = event.currentTarget.value;
            const bad = check?.(text);
            setTyped(bad ? text : null);
            if (!bad) onChange(text);
          }}
        />
      </span>
      {mistake || hint ? (
        <p id={`${id}-hint`} className={mistake ? "field-wrong" : "field-hint"} role={mistake ? "alert" : undefined}>
          {mistake ?? hint}
        </p>
      ) : null}
    </div>
  );
}

export function SelectField({ label, value, options, onChange, bare = false, className = "" }: { label: string; value: string; options: readonly (readonly [value: string, title: string])[]; onChange: (value: string) => void; bare?: boolean; className?: string }) {
  const id = useId();
  return (
    <div className={`select-field ${className}`}>
      <label htmlFor={id} className={bare ? "aloud" : "field-name"}>
        {label}
      </label>
      <span className="field-box">
        <select id={id} value={value} onChange={(event) => onChange(event.currentTarget.value)}>
          {options.map(([key, title]) => (
            <option key={key} value={key}>
              {title}
            </option>
          ))}
        </select>
        <ChevronDown size={18} aria-hidden="true" />
      </span>
    </div>
  );
}

type Choice<T extends string> = { value: T; title: string; icon?: ReactNode; bare?: boolean };
/** One of several, as keys that stay down. Arrow keys move between them. */
export function KeyChoice<T extends string>({ label, bare = false, value, options, onChange, className = "" }: { label: string; bare?: boolean; value: T; options: readonly Choice<T>[]; onChange: (value: T) => void; className?: string }) {
  const name = useId();
  return (
    <fieldset className={`key-choice ${className}`}>
      <legend className={bare ? "aloud" : "field-name"}>{label}</legend>
      <div className="key-row">
        {options.map((option) => (
          <label key={option.value} className="key" data-size="small" title={option.bare ? option.title : undefined}>
            <input type="radio" name={name} className="aloud" checked={option.value === value} onChange={() => onChange(option.value)} />
            {option.icon}
            <span className={option.bare ? "aloud" : undefined}>{option.title}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Yes or no: a key with a lamp. */
export function SwitchKey({ on, onChange, children, disabled }: { on: boolean; onChange: (on: boolean) => void; children: ReactNode; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={on} disabled={disabled} className="key switch-key" data-size="small" onClick={() => onChange(!on)}>
      <span className="lamp" aria-hidden="true" />
      <span>{children}</span>
    </button>
  );
}
