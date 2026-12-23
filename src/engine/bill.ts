// An estimate as a table with one row for every line of the receipt. InvoiceCraft turns the rows into the lines
// of an invoice and puts the tax on top. So the prices in it are without tax, and together with the tax they come
// to exactly the total of the receipt.
import type { Answers, Config } from "./config";
import { math, quotes } from "./kit";
import type { Num } from "./number";
import type { QuoteWords, Row } from "./quote";

export type BillRow = { description: string; quantity: string; price: string; tax: string };
export type BillWords = QuoteWords & { rounding: string };

const hundred = math.make(100n);
/**
 * The amount without tax that comes to this total once the tax is put on it. Some totals cannot be reached:
 * with 19%, 0.02 becomes 0.02 and 0.03 becomes 0.04. What is missing then is `rest`.
 */
function withoutTax(total: bigint, tax: Num): { net: bigint; rest: bigint } {
  const taxed = (net: bigint) => net + math.whole(math.over(math.times(math.make(net), tax), hundred));
  const near = math.whole(math.over(math.times(math.make(total), hundred), math.add(hundred, tax)));
  const net = [near, near - 1n, near + 1n].find((one) => taxed(one) === total) ?? near;
  return { net, rest: total - taxed(net) };
}

/** The rows of the table, or nothing when a formula fails: then there is no total either. */
export function billOf(config: Config, answers: Answers, today: number, words: BillWords): BillRow[] | undefined {
  const { quote, items, sums } = quotes.write(config, answers, today, words);
  if (quote.faults.length) return undefined;
  const digits = quotes.digitsOf(config.currency);
  const coin = math.make(10n ** BigInt(digits));
  const rate = math.from(config.tax);
  const included = config.taxed && config.tax > 0;
  // Subtotal and tax are no lines: whoever reads the table adds them up again.
  const lines: Row[] = [...items, ...sums.filter((row) => row.coins !== undefined)];
  const amounts = lines.map(({ coins = 0n }) => (included ? math.whole(math.over(math.times(math.make(coins), hundred), math.add(hundred, rate))) : coins));
  let rest = 0n;
  if (included) {
    const wanted = withoutTax(quote.total, rate);
    // Every line was rounded by itself. The coins that are missing now go where they weigh least.
    const size = (amount: bigint) => (amount < 0n ? -amount : amount);
    const largest = amounts.reduce((best, amount, index) => (size(amount) > size(amounts[best]) ? index : best), 0);
    const missing = wanted.net - amounts.reduce((sum, amount) => sum + amount, 0n);
    if (missing) amounts[largest] += missing;
    rest = wanted.rest;
  }

  /** Written with a point and at least the decimals of the currency. Nothing when that would not be exact. */
  const decimal = (value: Num): string | undefined => {
    const text = math.plain(value);
    if (math.compare(math.from(text), value)) return undefined;
    const [whole, part = ""] = text.split(".");
    return digits ? `${whole}.${part.padEnd(digits, "0")}` : text;
  };
  const written = (amount: bigint): string => decimal(math.over(math.make(amount), coin)) ?? "0";
  const tax = `${math.plain(rate)}%`;
  const rows = lines.map(({ key, name, detail = "", times }, index): BillRow => {
    const amount = math.over(math.make(amounts[index]), coin);
    if (times) {
      const price = included ? math.over(amount, times.count) : times.price;
      const [quantity, each] = [math.plain(times.count), decimal(price)];
      // Three for 0.335 are 1.01, and nobody can check that by multiplying. Such a line stands there as one amount.
      const exact = each !== undefined && !math.compare(math.times(price, times.count), amount) && !math.compare(math.from(quantity), times.count);
      if (exact) return { description: name, quantity, price: each, tax };
    }
    // Prices in the detail contain the tax, and this one does not.
    const about = !included ? detail : times ? times.answer : key === "minimum" ? "" : detail;
    return { description: quotes.join(name, about), quantity: "1", price: written(amounts[index]), tax };
  });
  return rest ? [...rows, { description: words.rounding, quantity: "1", price: written(rest), tax: "0%" }] : rows;
}

/** Texts that a spreadsheet would take for a formula get an apostrophe, and those with signs of the table quotation marks. */
const cell = (text: string): string => (/[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text);
const harmless = (text: string): string => (/^[=+\-@]/.test(text) ? `'${text}` : text);

/** The rows as a file. Its headings are always English, because other programs look for them. */
export const csvOf = (rows: readonly BillRow[], currency: string): string =>
  `\uFEFF${[["Description", "Quantity", "Unit price", "Tax", "Currency"], ...rows.map(({ description, quantity, price, tax }) => [harmless(description), quantity, price, tax, currency])].map((cells) => `${cells.map(cell).join(",")}\r\n`).join("")}`;
