import { describe, expect, it } from "vitest";
import { type BillRow, type BillWords, billOf, csvOf } from "./bill";
import type { Config, Question } from "./config";
import { quotes } from "./kit";
import { settleTexts } from "./project";
import { fromTemplate, templateIds, templates } from "./templates";

const words: BillWords = { fee: "Base fee", included: "Included", yes: "Yes", floor: "Not paid out", discount: "{rate}% discount", minimum: "Minimum order", minimumNote: "raised to {amount}", subtotal: "Subtotal", tax: "{rate}% tax", taxed: "Includes {rate}% tax", deposit: "Deposit of {rate}%", balance: "Remaining balance", rounding: "Rounding" };
const ask = (key: string, about: Partial<Question>): Question => ({ key, kind: "number", name: key, help: "", min: 0, max: 1000, step: 1, unit: "", start: 1, way: "each", rate: 0, tiers: [], above: false, formula: "", options: [], showIf: "", ...about });
const shop = (about: Partial<Config>): Config => ({ ...templates.blank.config, currency: "EUR", locale: "en-US", ...about });
const bill = (config: Config, answers = quotes.begin(config)) => billOf(config, answers, 20_000, words) ?? [];

/** What an invoice comes to, reckoned without the engine: whole coins, and halves away from zero. */
function invoice(rows: BillRow[], digits: number): bigint {
  const scaled = (text: string, places: number) => {
    const [, minus, whole, part = ""] = /^(-?)(\d+)(?:\.(\d+))?$/.exec(text) ?? [];
    expect(whole, text).toBeDefined();
    return BigInt(`${minus}${whole}${part.padEnd(places, "0")}`);
  };
  const half = (value: bigint, by: bigint) => (value < 0n ? -((-value * 2n + by) / (2n * by)) : (value * 2n + by) / (2n * by));
  const taxes = new Map<string, bigint>();
  for (const { quantity, price, tax } of rows) {
    const line = scaled(quantity, 6) * scaled(price, 6);
    // Quantity times price needs no rounding.
    expect(line % 10n ** BigInt(12 - digits), `${quantity} × ${price}`).toBe(0n);
    taxes.set(tax, (taxes.get(tax) ?? 0n) + line / 10n ** BigInt(12 - digits));
  }
  return [...taxes].reduce((sum, [tax, net]) => sum + net + half(net * scaled(tax.replace("%", ""), 6), 100_000_000n), 0n);
}

it("writes one row for every line, with the discount and the minimum order as lines of their own", () => {
  const config = shop({ questions: [ask("Hours", { start: 3, rate: 40 }), ask("Travel", { kind: "switch", start: true, rate: 25 })], fee: 15, discount: 10, threshold: 100, minimum: 200, tax: 20 });
  // 120 + 25 + 15 = 160, less 16, raised by 56 to 200, and 40 of tax on it.
  expect(bill(config)).toEqual([
    { description: "Hours", quantity: "3", price: "40.00", tax: "20%" },
    { description: "Travel", quantity: "1", price: "25.00", tax: "20%" },
    { description: "Base fee", quantity: "1", price: "15.00", tax: "20%" },
    { description: "10% discount", quantity: "1", price: "-16.00", tax: "20%" },
    { description: "Minimum order: raised to €200.00", quantity: "1", price: "56.00", tax: "20%" },
  ]);
  expect(invoice(bill(config), 2)).toBe(24_000n);
});

it("takes the tax out of prices that contain it", () => {
  const config = shop({ questions: [ask("Shirts", { start: 3, rate: 11.9 }), ask("Print", { start: 3, rate: 9.99, unit: "pieces" })], tax: 19, taxed: true });
  // 35.70 contain 5.70 of tax. 29.97 without tax are 25.18, which is no price for three.
  // The receipt says 65.67. 55.18 and 19% come to 65.66, and 55.19 to 65.68: the cent needs a line of its own.
  expect(bill(config)).toEqual([
    { description: "Shirts", quantity: "3", price: "10.00", tax: "19%" },
    { description: "Print: 3 pieces", quantity: "1", price: "25.18", tax: "19%" },
    { description: "Rounding", quantity: "1", price: "0.01", tax: "0%" },
  ]);
  expect(quotes.open(config, quotes.begin(config), 20_000).quote().total).toBe(6567n);
});

it("says what was answered where a line has no price of its own", () => {
  const config = shop({
    questions: [
      ask("Which castle?", { kind: "list", options: [{ key: "a", name: "Dragon, large", price: 140 }], start: "a" }),
      ask("Day", { kind: "date", way: "none", start: "2027-06-05" }),
      ask("Cable", { start: 3, rate: 0.335, unit: "m" }),
    ],
  });
  expect(bill(config)).toEqual([
    { description: "Which castle? Dragon, large", quantity: "1", price: "140.00", tax: "0%" },
    { description: "Day: Saturday, June 5, 2027", quantity: "1", price: "0.00", tax: "0%" },
    { description: "Cable: 3 m × €0.335", quantity: "1", price: "1.01", tax: "0%" },
  ]);
});

it("has a line for what is taken off beyond the price, and none at all without a price", () => {
  const voucher = shop({ questions: [ask("Hours", { rate: 10 })], own: [{ key: "gift", name: "Voucher", rate: -50, formula: "rate" }] });
  expect(bill(voucher).map(({ description, price }) => [description, price])).toEqual([["Hours", "10.00"], ["Voucher", "-50.00"], ["Not paid out", "40.00"]]);
  expect(billOf(shop({ questions: [ask("Hours", { way: "formula", formula: "1 / 0" })] }), {}, 20_000, words)).toBeUndefined();
});

describe("the table comes to exactly the total of the receipt", () => {
  it("for every example, with and without tax in the prices", () => {
    for (const id of templateIds) {
      const config = settleTexts(fromTemplate(id), "en");
      for (const taxed of [false, true])
        for (const tax of [0, 7.5, 19, 20]) {
          const variant = { ...config, tax, taxed };
          const { total } = quotes.open(variant, quotes.begin(variant), 20_000).quote();
          expect(invoice(bill(variant), quotes.digitsOf(variant.currency)), `${id} ${tax} ${taxed}`).toBe(total);
        }
    }
  });

  it("for a thousand calculators with odd prices", () => {
    let seed = 7;
    const dice = (most: number) => {
      seed = (seed * 48_271) % 2_147_483_647;
      return seed % (most + 1);
    };
    for (let round = 0; round < 1000; round += 1) {
      const currency = ["EUR", "JPY", "TND"][dice(2)];
      const tax = [0, 5.5, 7, 7.7, 19, 20, 21, 25][dice(7)];
      const config = shop({
        currency,
        questions: Array.from({ length: 1 + dice(4) }, (_, index) => ask(`q${index}`, { start: dice(40), rate: dice(20_000) / 100 })),
        fee: dice(900) / 10,
        own: dice(1) ? [{ key: "own", name: "Own", rate: dice(300) - 150, formula: "rate" }] : [],
        discount: dice(1) * dice(50),
        minimum: dice(1) * dice(900),
        tax,
        taxed: dice(1) === 1,
      });
      const { total } = quotes.open(config, quotes.begin(config), 20_000).quote();
      const rows = bill(config);
      expect(invoice(rows, quotes.digitsOf(currency)), JSON.stringify(config)).toBe(total);
      expect(rows.filter(({ description }) => description === "Rounding").every(({ price }) => /^-?0?\.?0*1$/.test(price)), JSON.stringify(rows)).toBe(true);
    }
  });
});

it("writes a file that every spreadsheet reads", () => {
  expect(csvOf([{ description: '=1+1, "so called"', quantity: "2", price: "-3.50", tax: "0%" }], "EUR")).toBe('\uFEFFDescription,Quantity,Unit price,Tax,Currency\r\n"\'=1+1, ""so called""",2,-3.50,0%,EUR\r\n');
});
