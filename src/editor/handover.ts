// Carries a calculator from another page of this app into the editor.
import type { Draft } from "@/engine/project";

const place = "calccanvas:open";

/** Call it during the click on a link to the editor. */
export function handOver(draft: Draft): void {
  try {
    sessionStorage.setItem(place, JSON.stringify(draft));
  } catch {
    // Without storage the editor opens with what it has.
  }
}
/** The calculator that was handed over, once. */
export function takeOver(): unknown {
  try {
    const text = sessionStorage.getItem(place);
    sessionStorage.removeItem(place);
    return text ? JSON.parse(text) : undefined;
  } catch {
    return undefined;
  }
}
