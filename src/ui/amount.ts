// Numbers the way people type them: 12.5, 12,50, 1 250, 1.250,50 or ١٢٫٥.

/** The sign before the decimals and the one between the thousands. */
export type Marks = { decimal: string; group: string };
const english: Marks = { decimal: ".", group: "," };
/** How a language writes numbers: 1.250,50 in German, 1,250.50 in English. */
export function marksOf(language: string): Marks {
  const parts = new Intl.NumberFormat(language, { numberingSystem: "latn" }).formatToParts(1_234_567.5);
  const sign = (type: "decimal" | "group") => parts.find((part) => part.type === type)?.value ?? english[type];
  return { decimal: sign("decimal"), group: sign("group") };
}

/** Whole numbers with or without groups: 1250, 1,250,000 or 12,50,000 as in India. The same sign stands between all of them. */
const whole = /^(?:\d*|\d{1,3}(?:([., ])\d{3})(?:\1\d{3})*|\d{1,2}(?:([., ])\d{2})(?:\2\d{2})*\2\d{3})$/;

/**
 * The number in a text, or nothing when it cannot be told: 1.5.2 and 12 50 are no numbers. "1.250" is a thousand
 * and more where a point groups thousands, and a little more than one elsewhere.
 */
export function readAmount(text: string, marks: Marks = english): number | undefined {
  const plain = text
    .normalize("NFKC")
    // Digits of other scripts: every block of them starts at a zero.
    .replace(/\p{Nd}/gu, (digit) => {
      if (digit <= "9") return digit;
      let zero = digit.codePointAt(0) ?? 0;
      while (/\p{Nd}/u.test(String.fromCodePoint(zero - 1)) && (digit.codePointAt(0) ?? 0) - zero < 9) zero -= 1;
      return String((digit.codePointAt(0) ?? 0) - zero);
    })
    .trim()
    // What only ever groups digits.
    .replace(/[\s\u2019'_\u066c]/g, " ")
    .replace(/\u066b/g, ".")
    .replace(/[\u2212\u2013]/g, "-");
  const [, minus = "", written = ""] = /^(-?) ?([\d., ]*\d[\d., ]*)$/.exec(plain) ?? [];
  if (!written) return undefined;
  // A sign at the very end is one that somebody is about to go on from.
  const body = written.replace(/[., ]$/, "");
  const signs = body.match(/[., ]/g) ?? [];
  const last = signs[signs.length - 1];
  const once = signs.filter((sign) => sign === last).length === 1;
  const at = last ? body.lastIndexOf(last) : -1;
  const thousands = signs.length === 1 && last === marks.group && last !== marks.decimal && /^[1-9]\d{0,2}[.,]\d{3}$/.test(body);
  const broken = once && last !== " " && !thousands;
  const [size, decimals] = broken ? [body.slice(0, at), body.slice(at + 1)] : [body, ""];
  if (!whole.test(size)) return undefined;
  const value = Number(`${minus}${size.replace(/[., ]/g, "") || "0"}.${decimals || "0"}`);
  return Number.isFinite(value) ? value : undefined;
}

/**
 * Written for a field: no separators, so that it reads back as the same number.
 * With `digits`, a broken amount has at least that many decimals: 0.80, but 15.
 */
export const writeAmount = (value: number, digits = 0, marks: Marks = english): string =>
  value.toLocaleString("en-US", { useGrouping: false, minimumFractionDigits: Number.isInteger(value) ? 0 : digits, maximumFractionDigits: 6 }).replace(".", marks.decimal);

/** The sign of a currency, the side it stands on, and how many decimals it has. */
export function signOf(currency: string, locale?: string): { before: string; after: string; digits: number } {
  const format = new Intl.NumberFormat(locale, { style: "currency", currency, currencyDisplay: "narrowSymbol" });
  const digits = format.resolvedOptions().maximumFractionDigits ?? 2;
  const parts = format.formatToParts(1);
  const at = parts.findIndex((part) => part.type === "currency");
  const sign = parts[at]?.value ?? currency;
  return at <= 0 ? { before: sign, after: "", digits } : { before: "", after: sign, digits };
}
