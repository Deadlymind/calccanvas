// The one set of engine functions that the whole app uses.
import { createFormula } from "./formula";
import { createMath } from "./number";
import { createQuote } from "./quote";

export const math = createMath();
export const formula = createFormula(math);
export const quotes = createQuote(math, formula);

/** Today as a day number, by the clock on this device. */
export const today = (now = new Date()): number => Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86_400_000;
