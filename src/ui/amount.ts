// Numbers the way people type them: 12.5, 12,50, 1 250, 1.250,50 or ١٢٫٥.

/** The number in a text, or nothing when there is none. */
export function readAmount(text: string): number | undefined {
  const plain = text
    .normalize("NFKC")
    // Digits of other scripts: every block of them starts at a zero.
    .replace(/\p{Nd}/gu, (digit) => {
      if (digit <= "9") return digit;
      let zero = digit.codePointAt(0) ?? 0;
      while (/\p{Nd}/u.test(String.fromCodePoint(zero - 1)) && (digit.codePointAt(0) ?? 0) - zero < 9) zero -= 1;
      return String((digit.codePointAt(0) ?? 0) - zero);
    })
    .replace(/[\s\u2019'_\u066c]/g, "")
    .replace(/\u066b/g, ".")
    .replace(/[\u2212\u2013]/g, "-");
  if (!/^-?[\d.,]*\d[\d.,]*$/.test(plain)) return undefined;
  const [point, comma] = [plain.lastIndexOf("."), plain.lastIndexOf(",")];
  // The last sign is the decimal one, unless it is repeated and so only groups digits.
  const last = Math.max(point, comma);
  const decimal = plain[last];
  const repeated = decimal !== undefined && plain.indexOf(decimal) !== last;
  const other = point >= 0 && comma >= 0;
  // "1,250" is a thousand and more, "12,50" is not, and "0,250" cannot be.
  const groups = repeated || (!other && decimal === "," && /^-?[1-9]\d{0,2},\d{3}$/.test(plain));
  const text2 = last < 0 ? plain : groups ? plain.replace(/[.,]/g, "") : `${plain.slice(0, last).replace(/[.,]/g, "")}.${plain.slice(last + 1)}`;
  const value = Number(text2);
  return Number.isFinite(value) ? value : undefined;
}

/**
 * Written for a field: no separators, so that it reads back as the same number.
 * With `digits`, a broken amount has at least that many decimals: 0.80, but 15.
 */
export const writeAmount = (value: number, digits = 0): string => value.toLocaleString("en-US", { useGrouping: false, minimumFractionDigits: Number.isInteger(value) ? 0 : digits, maximumFractionDigits: 6 });

/** The sign of a currency, the side it stands on, and how many decimals it has. */
export function signOf(currency: string, locale?: string): { before: string; after: string; digits: number } {
  const format = new Intl.NumberFormat(locale, { style: "currency", currency, currencyDisplay: "narrowSymbol" });
  const digits = format.resolvedOptions().maximumFractionDigits ?? 2;
  const parts = format.formatToParts(1);
  const at = parts.findIndex((part) => part.type === "currency");
  const sign = parts[at]?.value ?? currency;
  return at <= 0 ? { before: sign, after: "", digits } : { before: "", after: sign, digits };
}
