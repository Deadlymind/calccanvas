"use client";
import { type RefObject, useEffect, useLayoutEffect, useRef, useState } from "react";

type Props = {
  /** The place in the calculator where the text stands. */
  slot: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  multiline?: boolean;
  onFocus?: () => void;
  onBlur?: () => void;
  ref?: RefObject<HTMLSpanElement | null>;
};
const useBeforePaint = typeof window === "undefined" ? useEffect : useLayoutEffect;

/** A text of the calculator that is written right where it stands. */
export function Editable({ slot, label, value, onChange, placeholder, multiline = false, onFocus, onBlur, ref }: Props) {
  const own = useRef<HTMLSpanElement>(null);
  const node = ref ?? own;
  // From here on the browser owns the text; it is only replaced when it differs.
  const [first] = useState(value);
  const read = (element: HTMLElement) => {
    const text = (element.textContent ?? "").replaceAll("\u00a0", " ");
    return multiline ? text.replace(/\n$/, "") : text.replace(/\s*\n\s*/g, " ");
  };
  useBeforePaint(() => {
    const element = node.current;
    if (!element || read(element) === value) return;
    element.textContent = value;
    if (document.activeElement === element) getSelection()?.collapse(element, element.childNodes.length);
  }, [value]);
  return (
    // biome-ignore lint/a11y/useSemanticElements: an input could not flow and wrap like the text it stands for
    <span
      ref={node}
      slot={slot}
      role="textbox"
      tabIndex={0}
      className="editable"
      contentEditable="plaintext-only"
      suppressContentEditableWarning
      aria-label={label}
      aria-multiline={multiline}
      data-placeholder={placeholder}
      dir="auto"
      onFocus={onFocus}
      onBlur={onBlur}
      onInput={(event) => {
        const element = event.currentTarget;
        const text = read(element);
        // A last invisible line break would hide the placeholder; a pasted one does not belong in a title.
        if (!text || (!multiline && element.textContent?.includes("\n"))) element.textContent = text;
        onChange(text);
      }}
      onKeyDown={(event) => {
        if (event.nativeEvent.isComposing || (event.key !== "Escape" && (multiline || event.key !== "Enter"))) return;
        event.preventDefault();
        event.currentTarget.blur();
      }}
    >
      {first}
    </span>
  );
}
