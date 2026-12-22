// Exact numbers. Money is never held in floating point here: every value is a
// fraction of two whole numbers, and it is rounded once, when it becomes money.
//
// The exported calculator carries the source of this function, so nothing in
// it may refer to anything outside of it. See src/widget/export.ts.

/** An exact fraction, always reduced, with the sign on top. */
export type Num = { readonly n: bigint; readonly d: bigint };
export type Rounding = "near" | "up" | "down";

export function createMath() {
  const make = (over: bigint, under = 1n): Num => {
    let [a, b] = [over < 0n ? -over : over, under < 0n ? -under : under];
    while (b) [a, b] = [b, a % b];
    const shared = under < 0n ? -(a || 1n) : a || 1n;
    return { n: over / shared, d: under / shared };
  };
  const zero = make(0n);

  /** Reads a number the way it was typed: "12.50", 0.8 or 1e-7. */
  const from = (value: number | string): Num => {
    const parts = /^(-?)(\d*)(?:\.(\d*))?(?:e([+-]?\d{1,2}))?$/i.exec(String(value).trim());
    if (!parts || !(parts[2] || parts[3])) throw new Error("That is not a number.");
    const [, sign, whole, fraction = "", exponent = "0"] = parts;
    const digits = BigInt(whole + fraction) * (sign ? -1n : 1n);
    const shift = Number(exponent) - fraction.length;
    return shift < 0 ? make(digits, 10n ** BigInt(-shift)) : make(digits * 10n ** BigInt(shift));
  };

  const add = (a: Num, b: Num) => make(a.n * b.d + b.n * a.d, a.d * b.d);
  const less = (a: Num, b: Num) => make(a.n * b.d - b.n * a.d, a.d * b.d);
  const times = (a: Num, b: Num) => make(a.n * b.n, a.d * b.d);
  /** The caller makes sure that `b` is not zero. */
  const over = (a: Num, b: Num) => make(a.n * b.d, a.d * b.n);
  /** Below zero, zero or above it, like the comparison of a sort. */
  const compare = (a: Num, b: Num) => {
    const gap = a.n * b.d - b.n * a.d;
    return gap < 0n ? -1 : gap > 0n ? 1 : 0;
  };

  /** To a whole number. Halves go away from zero, as they do on an invoice. */
  const whole = ({ n, d }: Num, way: Rounding = "near"): bigint => {
    const size = n < 0n ? -n : n;
    if (way === "near") {
      const rounded = (2n * size + d) / (2n * d);
      return n < 0n ? -rounded : rounded;
    }
    const floor = n < 0n ? -((size + d - 1n) / d) : n / d;
    return way === "up" && floor * d !== n ? floor + 1n : floor;
  };
  /** To a multiple of `step`: step(13, 5, "up") is 15. */
  const step = (value: Num, size: Num, way?: Rounding) => times(make(whole(over(value, size), way)), size);

  /** Written out as a plain decimal, without needless zeros: "3.75". */
  const plain = (value: Num, places = 6): string => {
    const scaled = whole(times(value, make(10n ** BigInt(places))));
    const digits = String(scaled < 0n ? -scaled : scaled).padStart(places + 1, "0");
    const cut = digits.length - places;
    const text = places ? `${digits.slice(0, cut)}.${digits.slice(cut)}`.replace(/\.?0+$/, "") : digits;
    return scaled < 0n ? `-${text}` : text;
  };

  return { make, zero, from, add, less, times, over, compare, whole, step, plain };
}
export type MathKit = ReturnType<typeof createMath>;
