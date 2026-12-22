"use client";
import { type ReactNode, useState } from "react";
import "./popup.css";

/**
 * Lets a sheet hang from the button that opens it. Call it in the click of a
 * button whose `popoverTarget` is the sheet; opening and closing is up to the browser.
 */
export function hangFrom(button: HTMLElement, id: string): void {
  const sheet = document.getElementById(id);
  if (!sheet) return;
  const at = button.getBoundingClientRect();
  const below = at.top + at.height / 2 < innerHeight / 2;
  const left = at.left + at.width / 2 < innerWidth / 2;
  Object.assign(sheet.style, {
    top: below ? `${at.bottom + 8}px` : "auto",
    bottom: below ? "auto" : `${innerHeight - at.top + 8}px`,
    left: left ? `${Math.max(12, at.left)}px` : "auto",
    right: left ? "auto" : `${Math.max(12, innerWidth - at.right)}px`,
    maxHeight: `${Math.max(200, (below ? innerHeight - at.bottom : at.top) - 20)}px`,
  });
}
export const closePopup = (id: string): void => {
  const sheet = document.getElementById(id);
  if (sheet?.matches(":popover-open")) sheet.hidePopover();
};

/** Its contents exist only while it is open. */
export function Popup({ id, label, className = "", focusFirst = false, onOpen, children }: { id: string; label: string; className?: string; focusFirst?: boolean; onOpen?: () => void; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <section
      id={id}
      popover="auto"
      aria-label={label}
      className={`popup ${className}`}
      onBeforeToggle={(event) => {
        if (event.newState !== "open") return;
        setOpen(true);
        onOpen?.();
      }}
      onToggle={(event) => {
        if (event.newState === "closed") setOpen(false);
        else if (focusFirst) event.currentTarget.querySelector<HTMLElement>("button:not(:disabled), a, input")?.focus({ preventScroll: true });
      }}
    >
      {open ? children : null}
    </section>
  );
}
