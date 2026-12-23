import { describe, expect, it } from "vitest";
import type { Config } from "./config";
import { doubt, examine, layOpen, problemsOf, rename, renameEverywhere, rowsOf, writeRows } from "./examine";
import type { Node, Value } from "./formula";
import { math, quotes } from "./kit";
import { nameFor } from "./names";
import { settleTexts } from "./project";
import { fromTemplate } from "./templates";

const castle = settleTexts(fromTemplate("castle"), "en");
const move = settleTexts(fromTemplate("move"), "en");
const check = (source: string, config: Config = castle, wants: "amount" | "condition" = "amount") => {
  const found = examine({ where: "x", source, wants, rate: true, subtotal: false }, config);
  return found?.text.replace(/\{(\w+)\}/g, (_, name: string) => found.values[name]);
};

it("finds mistakes in parts that are not in use yet", () => {
  expect(check("if(weekend, 1, childen * 2)")).toBe("There is no answer called “childen”. Did you mean “children”?");
  expect(check("rate * castle")).toBe("“castle” is a choice, not a number. Use price(castle) for what it costs.");
  expect(check('if(castle = "drgon", 1, 0)')).toBe("“castle” has no option called “drgon”. It has: “classic”, “dragon”, “pirate”.");
  expect(check("weekend")).toBe("This gives yes or no, not an amount. Write what it costs: if(…, 50, 0).");
  expect(check("day * 3", move)).toBe("“day” is a date, not a number. Use weekend(day), weekday(day), month(day) or daysuntil(day).");
  expect(check("weekend and hours > 4", castle, "condition")).toBeUndefined();
  expect(problemsOf(castle)).toEqual([]);
});

it("knows which answer is meant when its title is written instead of its name", () => {
  const ask = (key: string, name: string) => ({ ...castle.questions[1], key, name });
  const config = { ...castle, questions: [ask("extra_hours", "Extra hours"), ask("anzahl_der_gaste", "Anzahl der Gäste"), ask("grosse", "Größe"), castle.questions[0]] };
  expect(check("Extra hours * 2", config)).toBe("In formulas this answer is called “extra_hours”, in one word.");
  expect(check("2 * Anzahl der Gäste", config)).toBe("In formulas this answer is called “anzahl_der_gaste”, in one word.");
  expect(check("gäste * 2", config)).toBe("There is no answer called “gäste”. Did you mean “anzahl_der_gaste”?");
  expect(check("Größe * 2", config)).toBe("There is no answer called “größe”. Did you mean “grosse”?");
  expect(check("groesse * 2", config)).toBe("There is no answer called “groesse”. Did you mean “grosse”?");
  expect(check("if(castle = dragon, 1, 2)", config)).toBe("“dragon” is an option, so it needs quotation marks: \"dragon\".");
});

it("asks about formulas that count in another way than they look", () => {
  const ask = (source: string, locale = "en-GB") => {
    const found = doubt({ where: "x", source, wants: "amount", rate: true, subtotal: true }, { ...castle, locale });
    return found && [found.text.replace(/\{(\w+)\}/g, (_, name: string) => found.values[name]), source.slice(found.at, found.to)];
  };
  expect(ask("min(hours * 1,5, 8)")).toEqual(["“1,5” counts as two values. For one number write 1.5, for two put a space after the comma.", "1,5"]);
  expect(ask("subtotal + 10%")).toEqual(["“10%” alone is a very small number: 10% is 0.1. For a share of what stands before it, write subtotal * (1 + 10%).", "10%"]);
  expect(ask("hours * 2 - children - rate%")?.[0]).toMatch(/write \(hours \* 2 - children\) \* \(1 - rate%\)\.$/);
  expect(ask("1.250 * hours", "de-DE")).toEqual(["“1.250” counts as 1.25, because a point stands before the decimals. For a thousand write 1250.", "1.250"]);
  // What is meant as it stands is left in peace.
  for (const source of ["1.250 * hours", "max(1, 5)", "min(hours * 1,5; 8)", "if(hours>3,50,0)", "hours * (1 + 10%)", "subtotal * 110%", "rate% * subtotal", "hours +"]) expect(ask(source)).toBeUndefined();
});

it("looks at both ends of an if", () => {
  expect(check("if(hours > 3, 5, weekend)")).toBe("This gives yes or no, not an amount. Write what it costs: if(…, 50, 0).");
  expect(check("2 * if(weekend, hours, castle)")).toBe("“castle” is a choice, not a number. Use price(castle) for what it costs.");
  expect(check("weekday(if(piano, day, rooms))", move)).toBe("“weekday” needs a date, for example the answer to a date question.");
  expect(check('if(weekend, 4, "dragon") = castle', castle, "condition")).toBe("“castle” is a choice. Compare it with one of its options: “classic”, “dragon”, “pirate”.");
  expect(check('if(weekend, "classic", "dragon") = castle', castle, "condition")).toBeUndefined();
  expect(check("if(weekend, if(hours > 3, 5, 1), hours * 2)")).toBeUndefined();
});

it("finds formulas that wait for each other", () => {
  const round = { ...castle, questions: castle.questions.map((question) => (question.key === "hours" ? { ...question, formula: "price(popcorn)" } : question.key === "popcorn" ? { ...question, formula: "1 + price(hours)" } : question)) };
  expect(problemsOf(round).map(({ where, values }) => [where, values.path])).toEqual([["popcorn.formula", "hours → popcorn → hours"]]);
});

it("renames an answer in every formula and every kept order", () => {
  expect(rename('hours * price(hours) + if(hours = "hours", 1, 0)', "hours", "time")).toBe('time * price(time) + if(time = "hours", 1, 0)');
  expect(rename("children + (", "children", "kids")).toBe("kids + (");
  const renamed = renameEverywhere(castle, "children", "kids");
  expect(renamed.own[0].formula).toBe("rate * roundup(kids / 12)");
  expect(renamed.trials[0].answers.kids).toBe(10);
  expect(quotes.open(renamed, quotes.begin(renamed), 1).quote().total).toBe(quotes.open(castle, quotes.begin(castle), 1).quote().total);
});

describe("conditions as rows", () => {
  it("reads and writes them without changing their meaning", () => {
    for (const source of ['castle = "dragon" and children > 12', "not weekend", "weekend or hours <= 3"]) expect(writeRows(rowsOf(source, castle) ?? { join: "and", rows: [] }, castle)).toBe(source);
    expect(writeRows(rowsOf("weekend(day) or not weekend(day)", move) ?? { join: "and", rows: [] }, move)).toBe("weekend(day) or not weekend(day)");
  });
  it("leaves everything else to the formula", () => {
    for (const source of ["hours + 1 > 3", "weekend and (hours > 2 or children > 3)", 'castle = "igloo"', "hours >"]) expect(rowsOf(source, castle)).toBeUndefined();
  });
});

it("lays a formula open from the inside out", () => {
  const source = "rate * roundup(children / 12)";
  const values = new Map<Node, Value>();
  const parsed = quotes.parsed(source);
  quotes.open(castle, quotes.begin(castle), 1).trace(source, { rate: math.from(35) }, (node, value) => values.set(node, value));
  const steps = layOpen(parsed, values).map(({ from, to, level, value }) => [parsed.tokens.slice(from, to + 1).map((token) => token.text).join(""), level, math.plain(value as { n: bigint; d: bigint })]);
  expect(steps).toEqual([
    ["rate", 0, "35"],
    ["children", 0, "18"],
    ["children/12", 1, "1.5"],
    ["roundup(children/12)", 2, "2"],
    ["rate*roundup(children/12)", 3, "70"],
  ]);
});

it("makes names that formulas can use", () => {
  expect(["How many children?", "48-hour turnaround", "Café für alle", "城のサイズ", "123", "Rate", "Количество гостей", "Объём ёлки"].map((text) => nameFor(text, ["rate_2"]))).toEqual(["how_many_children", "hour_turnaround", "cafe_fur_alle", "城のサイズ", "answer", "rate_3", "количество_гостей", "объём_ёлки"]);
});
