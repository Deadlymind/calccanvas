import { formula, math, quotes } from "../engine/kit";
import { createWidget } from "./runtime";

/** Puts a calculator into an element of this app. */
export const mount = createWidget(math, formula, quotes);
