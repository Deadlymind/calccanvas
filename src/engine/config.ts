// What a calculator consists of, and what a project file may contain.
import type { Num } from "./number";

export const kinds = ["slider", "stepper", "number", "switch", "list", "pictures", "date"] as const;
export type Kind = (typeof kinds)[number];
export const styles = ["page", "classic", "counter", "night", "poster", "sketch"] as const;
export type Style = (typeof styles)[number];
/** Nothing, so much for each one, less when it is more, or a formula of one's own. */
export const ways = ["none", "each", "volume", "formula"] as const;
export type Way = (typeof ways)[number];

export type Option<Text = string> = { key: string; name: Text; price: number; picture?: string };
export type Tier = { from: number; rate: number };
export type Question<Text = string> = {
  /** Its name in formulas. */
  key: string;
  kind: Kind;
  name: Text;
  help: Text;
  /** For slider, stepper and number. */
  min: number;
  max: number;
  step: number;
  unit: Text;
  /** The answer it begins with: a number, on or off, the key of an option, or a date. */
  start: number | boolean | string;
  way: Way;
  /** For each one, or for the switch. Formulas call it "rate". */
  rate: number;
  tiers: Tier[];
  /** Only the part above a step gets its price, instead of every piece. */
  above: boolean;
  formula: string;
  options: Option<Text>[];
  /** Asked only while this holds. Empty means always. */
  showIf: string;
};
/** A line of one's own on the quote: a supplement, a fee or something taken off. */
export type Own<Text = string> = { key: string; name: Text; rate: number; formula: string };
export type Answers = Record<string, number | boolean | string>;
/**
 * An order that is kept to see what a change of prices does to it. `day` is the day it was kept, as a day number:
 * what is due in two weeks stays due in two weeks, or the calendar would look like a change of prices.
 */
export type Trial<Text = string> = { name: Text; answers: Answers; expected?: string; day?: number };
export type Request = {
  way: "off" | "mail" | "form";
  /** Where the mail goes. */
  mail: string;
  /** Where the form is sent. */
  address: string;
  phone: boolean;
  note: boolean;
};
export type Config<Text = string> = {
  version: 2;
  title: Text;
  intro: Text;
  footer: Text;
  currency: string;
  locale?: string;
  style: Style;
  /** A colour, or "page" for the colour of the links around it. */
  accent: string;
  questions: Question<Text>[];
  fee: number;
  own: Own<Text>[];
  minimum: number;
  /** In percent, from this amount on. */
  discount: number;
  threshold: number;
  tax: number;
  /** The prices already contain the tax. */
  taxed: boolean;
  deposit: number;
  compare: boolean;
  request: Request;
  trials: Trial<Text>[];
};

export const isChoice = (kind: Kind) => kind === "list" || kind === "pictures";
export const isNumber = (kind: Kind) => kind === "slider" || kind === "stepper" || kind === "number";
export type { Num };
