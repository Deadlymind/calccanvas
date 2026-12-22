import type { KeyboardEvent } from "react";

/** Moves between tabs with the arrow keys, Home and End, in the direction of reading. It belongs on the list of the tabs. */
export const turnTabs = (at: number, count: number, open: (index: number) => void) => (event: KeyboardEvent<HTMLElement>) => {
  const [before, after] = [(at + count - 1) % count, (at + 1) % count];
  const mirrored = document.documentElement.dir === "rtl";
  const next = { Home: 0, End: count - 1, ArrowLeft: mirrored ? after : before, ArrowRight: mirrored ? before : after }[event.key];
  if (next === undefined) return;
  event.preventDefault();
  open(next);
  event.currentTarget.querySelectorAll<HTMLElement>("[role=tab]")[next]?.focus();
};
