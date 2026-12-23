import { describe, expect, it } from "vitest";
import type { Config, Question } from "./config";
import { quotes } from "./kit";
import { settleTexts } from "./project";
import type { QuoteWords, TellWords } from "./quote";
import { fromTemplate, templates } from "./templates";

const ask = (key: string, about: Partial<Question>): Question => ({ key, kind: "slider", name: key, help: "", min: 0, max: 1000, step: 1, unit: "", start: 0, way: "each", rate: 0, tiers: [], above: false, formula: "", options: [], showIf: "", ...about });
const shop = (about: Partial<Config>): Config => ({ ...templates.blank.config, currency: "USD", ...about });
const total = (config: Config, answers = quotes.begin(config), day = 20_000) => {
  const quote = quotes.open(config, answers, day).quote();
  const money = quotes.moneyOf(config.currency, config.locale);
  return { ...quote, texts: Object.fromEntries(quote.lines.map((line) => [line.key || line.from, money(line.amount)])), money };
};

it("applies threshold, discount, tax and deposit in that order", () => {
  const { money, ...quote } = total(shop({ questions: [ask("hours", { rate: 50, start: 2 })], fee: 80, threshold: 180, discount: 10, tax: 5, deposit: 25 }));
  expect([quote.subtotal, -quote.discount, quote.tax, quote.total, quote.deposit, quote.balance].map(money)).toEqual(["$180.00", "−$18.00", "$8.10", "$170.10", "$42.53", "$127.57"]);
});

it("rounds every line and every share in the coins of the currency", () => {
  const config = shop({ questions: [ask("units", { rate: 0.005, start: 3 })], fee: 100.73, tax: 10 });
  const { texts, tax, total: sum, money } = total(config);
  expect([texts.units, money(tax), money(sum)]).toEqual(["$0.02", "$10.08", "$110.83"]);
  expect(total({ ...config, currency: "JPY" }).total).toBe(111n);
  expect(total({ ...config, currency: "TND" }).total).toBe(110820n);
});

it("takes tax out of prices that already include it", () => {
  const quote = total(shop({ questions: [ask("units", { rate: 119, start: 1 })], tax: 19, taxed: true }));
  expect([quote.total, quote.tax]).toEqual([11900n, 1900n]);
});

it("raises small orders to the minimum, after the discount", () => {
  const config = shop({ questions: [ask("units", { rate: 10, start: 5 })], minimum: 80, discount: 10, threshold: 20 });
  expect(total(config)).toMatchObject({ subtotal: 5000n, discount: 500n, topUp: 3500n, total: 8000n });
  expect(total(config, { units: 20 })).toMatchObject({ discount: 2000n, topUp: 0n, total: 18000n });
});

describe("volume prices", () => {
  const tiers = [{ from: 100, rate: 8.4 }, { from: 25, rate: 11.9 }];
  it("gives every piece the price of the step it reaches", () => {
    const config = shop({ questions: [ask("shirts", { way: "volume", rate: 14.5, tiers })] });
    expect([24, 25, 99, 100].map((shirts) => total(config, { shirts }).total)).toEqual([34800n, 29750n, 117810n, 84000n]);
  });
  it("or only the pieces above each step", () => {
    const config = shop({ questions: [ask("km", { way: "volume", above: true, rate: 2, tiers: [{ from: 50, rate: 1.5 }, { from: 200, rate: 1 }] })] });
    expect([50, 60, 200, 300].map((km) => total(config, { km }).total)).toEqual([10000n, 11500n, 32500n, 42500n]);
  });
});

describe("questions that depend on others", () => {
  const config = shop({
    questions: [ask("shop", { kind: "switch", start: false, rate: 100 }), ask("products", { showIf: "shop", rate: 4, start: 10 }), ask("photos", { showIf: "products > 5", rate: 1, start: 10 }), ask("twice", { kind: "switch", start: true, way: "formula", formula: "price(products) * 2" })],
  });
  it("cost nothing while they are not asked, all the way down", () => {
    expect(total(config).texts).toEqual({ shop: "$0.00", twice: "$0.00" });
    expect(total(config, { shop: true, products: 10, photos: 10, twice: true }).texts).toEqual({ shop: "$100.00", products: "$40.00", photos: "$10.00", twice: "$80.00" });
  });
  it("say so when they wait for each other, and the rest still counts", () => {
    const round = shop({ questions: [ask("a", { showIf: "b > 0", rate: 1 }), ask("b", { showIf: "a > 0", rate: 1 }), ask("c", { start: 2, rate: 3 })] });
    const quote = total(round);
    expect(quote.faults[0].slip.message).toBe("This goes round in circles: {path}.");
    expect(quote.faults[0].slip.values.path).toBe("a → b → a");
    expect(quote.texts.c).toBe("$6.00");
  });
});

it("writes a question mark where a price cannot be worked out, and never that it is included", () => {
  const words = new Proxy({} as QuoteWords, { get: (_, name) => String(name) });
  const config = shop({ questions: [ask("units", { start: 4, way: "formula", formula: "100 / (units - 4)" }), ask("bag", { kind: "switch", start: true })], own: [{ key: "share", name: "Share", rate: 1, formula: "rate / 0" }] });
  const rows = (units: number) => quotes.write(config, { units, bag: true }, 20_000, words).items.map(({ name, amount }) => [name, amount]);
  expect(rows(4)).toEqual([["units", "?"], ["bag", "included"], ["Share", "?"]]);
  expect(rows(9)).toEqual([["units", "$20.00"], ["bag", "included"], ["Share", "?"]]);
});

describe("with a formula that fails", () => {
  const words = new Proxy({} as TellWords, { get: (_, name) => String(name) });
  const config = shop({ title: "Party", questions: [ask("guests", { max: 50, start: 10, way: "formula", formula: "100 / guests" })], fee: 15, own: [{ key: "cleaning", name: "Cleaning", rate: 10, formula: "subtotal * rate%" }], tax: 10, deposit: 20 });
  it("has no total, no sums and nothing that is made of them", () => {
    const { items, sums, after, total: sum } = quotes.write(config, { guests: 0 }, 20_000, words);
    // The fee alone would be 15.00, with its share and the tax 18.15. That is no price for this order.
    expect(items.map(({ name, amount }) => [name, amount])).toEqual([["guests", "?"], ["fee", "$15.00"], ["Cleaning", "?"]]);
    expect([sums, after, sum]).toEqual([[], [], "?"]);
  });
  it("says so in every text that leaves the calculator", () => {
    const text = quotes.tell(config, { guests: 0 }, 20_000, words);
    expect(text.split("\n")).toEqual(["Party", "", "guests: 0, ?", "fee: $15.00", "Cleaning: ?", "total: fault"]);
    const { address } = quotes.mailOf({ ...config, request: { ...config.request, way: "mail", mail: "a@b.example" } }, { guests: 0 }, 20_000, words);
    expect(decodeURIComponent(address)).toMatch(/total: fault$/);
    // 10 for each, 15 and 2.50 are 27.50, and with the tax 30.25.
    expect(quotes.tell(config, { guests: 10 }, 20_000, words)).toContain("total: $30.25");
  });
  it("does not blame a question that the failure has nothing to do with", () => {
    const two = shop({ questions: [ask("first", { start: 1, way: "formula", formula: "1 / 0" }), ask("second", { start: 2, rate: 5 }), ask("third", { start: 1, way: "formula", formula: "price(first) + 1" })] });
    expect(quotes.write(two, quotes.begin(two), 20_000, words).items.map(({ name, amount }) => [name, amount])).toEqual([["first", "?"], ["second", "$10.00"], ["third", "?"]]);
  });
});

it("fits an estimate into the address of a mail, whatever the script and however long", () => {
  const words = new Proxy({} as TellWords, { get: (_, name) => (name === "total" ? "মোট" : String(name)) });
  const long = "অনেক লম্বা একটি প্রশ্নের নাম যা কেউ পড়ে না";
  for (const count of [1, 5, 60]) {
    const config = shop({ title: long.repeat(3), questions: Array.from({ length: count }, (_, index) => ask(`q${index}`, { name: long, start: 3, rate: 2 })), request: { way: "mail", mail: "a+b@c.example", address: "", phone: false, note: false } });
    const { address, whole } = quotes.mailOf(config, quotes.begin(config), 20_000, words);
    expect(address.length).toBeLessThanOrEqual(1900);
    expect(address).toMatch(/^mailto:a%2Bb@c\.example\?subject=/);
    // The total is what nobody may miss.
    expect(decodeURIComponent(address)).toContain(`মোট: ${quotes.moneyOf("USD", "en-US")(BigInt(count) * 600n)}`);
    expect(whole).toBe(count === 1);
  }
});

it("puts no colon after a question mark", () => {
  expect([quotes.join("Which castle?", "Dragon slide"), quotes.join("Hours", "5"), quotes.join("何人ですか？", "5"), quotes.join("Yes", ""), quotes.join("", "5")]).toEqual(["Which castle? Dragon slide", "Hours: 5", "何人ですか？ 5", "Yes", "5"]);
});

it("keeps the letters and the sign of a currency together in Arabic", () => {
  expect(quotes.moneyOf("GBP", "ar-EG")(34_128n)).toMatch(/UK£\u200e$/);
  expect(quotes.moneyOf("EUR", "ar-EG")(34_128n)).toMatch(/€$/);
  expect(quotes.moneyOf("CAD", "vi-VN")(-34_128n)).toBe("−341,28\u00a0$");
});

it("never asks for less than nothing, and says what is not paid out", () => {
  const config = shop({ questions: [ask("units", { rate: 10, start: 1 })], own: [{ key: "gift", name: "Voucher", rate: -50, formula: "rate" }] });
  expect(total(config).total).toBe(0n);
  const words = new Proxy({} as QuoteWords, { get: (_, name) => String(name) });
  const lines = (about: Partial<Config>) => {
    const { items, sums, total: sum } = quotes.write({ ...config, ...about }, quotes.begin(config), 20_000, words);
    return [...items, ...sums, { name: "total", amount: sum }].map(({ name, amount }) => `${name} ${amount}`);
  };
  expect(lines({})).toEqual(["units $10.00", "Voucher −$50.00", "floor $40.00", "total $0.00"]);
  expect(lines({ minimum: 25 })).toEqual(["units $10.00", "Voucher −$50.00", "floor $40.00", "subtotal $0.00", "minimum $25.00", "total $25.00"]);
});

it("allows only answers that exist", () => {
  const hours = ask("hours", { min: 2, max: 10, step: 0.5 });
  expect([1, 11, 3.2, "4,5", "7", Number.NaN, null].map((answer) => quotes.settle(hours, answer))).toEqual([2, 10, 3, 2, 7, 2, 2]);
  expect(quotes.settle(ask("sevens", { min: 1, max: 10, step: 7 }), 9.9)).toBe(8);
  expect(["2027-02-28", "2027-02-30", "0002-02-28", "soon"].map((day) => quotes.settle(ask("day", { kind: "date" }), day))).toEqual(["2027-02-28", "", "", ""]);
  expect(quotes.settle(ask("which", { kind: "list", options: [{ key: "a", name: "A", price: 1 }] }), "b")).toBe("");
});

it("works out the templates as they open", () => {
  const sums = Object.fromEntries(Object.entries(templates).map(([id]) => {
    const config = settleTexts(fromTemplate(id as keyof typeof templates), "en");
    const quote = total(config);
    expect(quote.faults).toEqual([]);
    return [id, quote.money(quote.total)];
  }));
  expect(sums).toEqual({ castle: "£341.28", photography: "$860.00", website: "€1,700.00", event: "£1,365.00", shirts: "€750.00", move: "€673.00", blank: "€10.00" });
});

it("charges for weekends and for being in a hurry", () => {
  const move = settleTexts(fromTemplate("move"), "en");
  const answers = quotes.begin(move);
  const saturday = "2027-06-05";
  expect(total(move, { ...answers, day: saturday }).total - total(move, answers).total).toBe(9000n);
  const shirts = settleTexts(fromTemplate("shirts"), "en");
  const today = Date.parse(saturday) / 86_400_000;
  expect(total(shirts, { ...quotes.begin(shirts), needed: "2027-06-14" }, today).texts.express).toBe("€187.50");
  expect(total(shirts, { ...quotes.begin(shirts), needed: "2027-06-15" }, today).texts.express).toBe("€0.00");
});
