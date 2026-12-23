import { describe, expect, it } from "vitest";
import type { Scope, Slip, Value } from "./formula";
import { formula, math } from "./kit";

const day = (text: string) => ({ day: Date.parse(text) / 86_400_000 });
const answers: Record<string, Value> = { hours: math.from(5), children: math.from(18), weekend_day: true, castle: { words: ["dragon", "Dragon slide"] }, party: day("2027-06-05"), unknown: null };
const scope: Scope = { today: day("2027-06-01").day, value: (name) => (Object.hasOwn(answers, name) ? answers[name] : undefined), price: (name) => (name === "hours" ? math.from(30) : undefined) };
const work = (source: string) => {
  const value = formula.evaluate(formula.parse(source).node, scope);
  return formula.isNumber(value) ? math.plain(value) : value;
};
const slip = (source: string): Slip => {
  try {
    formula.evaluate(formula.parse(source).node, scope);
  } catch (error) {
    return error as Slip;
  }
  throw new Error(`${source} should not work`);
};

describe("arithmetic", () => {
  it("knows which sign goes first", () => {
    expect(["1 + 2 * 3", "(1 + 2) * 3", "10 ÷ 4 × 2 − 1", "-hours * -2", "200 * 20%", "2 + 10%"].map(work)).toEqual(["7", "9", "4", "10", "40", "2.1"]);
  });
  it("offers functions for prices", () => {
    expect(["35 * roundup(children / 12)", "max(0, hours - 3) * 15", "min(hours; 3)", "ROUND(12.345, 0.05)", "ceil(1.2)", "price(hours) * 2"].map(work)).toEqual(["70", "30", "3", "12.35", "2", "60"]);
  });
  it("reads a decimal comma where semicolons stand between the values", () => {
    // Five hours at 1.5 are 7.5. Read as two values, the smaller one of 5 and 5 would be 5.
    expect(["min(hours * 1,5; 8)", "max(0; 1,5)", "if(hours > 2; 1,5; 0)", "round(12,345; 0,05)", "max(1, 5)"].map(work)).toEqual(["7.5", "1.5", "1.5", "12.35", "5"]);
  });
  it("counts yes as one and an open question as nothing", () => {
    expect(["weekend_day * 50", "unknown + 3"].map(work)).toEqual(["50", "3"]);
  });
});

describe("conditions", () => {
  it("compares numbers, options by name or key, and dates", () => {
    expect(["hours > 2 and hours < 8", "castle = “Dragon Slide”", "castle <> 'dragon'", "not weekend_day or hours >= 5", 'party >= "2027-06-05"', "1 = 1.0"].map(work)).toEqual([true, true, false, true, true, true]);
  });
  it("only works out the side that counts", () => {
    expect(["if(hours > 3, 50, 1 / 0)", "if(no_such_thing = 1, 1, 2)"].map((source, index) => (index ? slip(source).values.name : work(source)))).toEqual(["50", "no_such_thing"]);
  });
  it("is never true for a question without an answer", () => {
    expect(["unknown < 5", "unknown = 0", "weekend(unknown)", "if(weekend(unknown), 90, 0)"].map(work)).toEqual([false, false, null, "0"]);
  });
  it("reads calendars", () => {
    expect(["weekend(party)", "weekday(party)", "month(party)", "daysuntil(party)"].map(work)).toEqual([true, "6", "6", "4"]);
  });
});

it("says in words what is wrong and where", () => {
  const cases: [string, string, number, number][] = [
    ["", "The formula is empty.", 0, 0],
    ["1 +", "The formula stops too early. Something is missing at the end.", 2, 3],
    ["12,5 * 2", "Write numbers with a point and without separators, like 1250.50.", 0, 4],
    ["2 * 1'250", "Write numbers with a point and without separators, like 1250.50.", 4, 9],
    ["1 250 * 2", "Write numbers with a point and without separators, like 1250.50.", 0, 5],
    ["1.250.000", "Write numbers with a point and without separators, like 1250.50.", 0, 9],
    ["if(hours > 2, 1,5, 0)", "Write numbers with a point and without separators, like 1250.50.", 14, 17],
    ["max(1", "This bracket is opened but never closed.", 3, 4],
    ["1)", "There is one closing bracket too many.", 1, 2],
    ["hours children", "Something is missing between “{left}” and “{right}”, such as + or *.", 0, 14],
    ["foo(2)", "There is no function called “{name}”. You can use: {list}.", 0, 3],
    ["if(1, 2)", "“{name}” works like this: {example}.", 0, 8],
    ["hour * 2", "There is no answer called “{name}”.", 0, 4],
    ["castle * 2", "This is a choice, not a number.", 0, 6],
    ["hours / 0", "This divides by zero.", 0, 9],
    ["5 $ 2", "“{sign}” has no meaning in a formula.", 2, 3],
    ['castle = "dragon', "The text that starts here needs a closing quotation mark.", 9, 16],
    ["1 < 2 < 3", "Compare two things at a time and join them with “and”, like hours > 2 and hours < 8.", 6, 7],
    ["weekend(hours)", "“{name}” needs a date, for example the answer to a date question.", 0, 14],
  ];
  for (const [source, text, at, to] of cases) {
    const found = slip(source);
    expect([source, found.message, found.at, found.to]).toEqual([source, text, at, to]);
  }
});

it("stops at formulas that nobody could read any more", () => {
  expect(work(`1${" + 1".repeat(240)}`)).toBe("241");
  for (const source of [`${"(".repeat(3000)}1${")".repeat(3000)}`, `${"-".repeat(5000)}1`, `1${"+1".repeat(5000)}`]) expect(slip(source).message).toBe("This formula is too long. Split it up, for example into several lines of your own.");
});

it("never runs a formula as code", () => {
  for (const source of ["constructor", "__proto__", "toString()", "hasOwnProperty(1)", "alert(1)", "window.location", "`x`"]) expect(() => work(source)).toThrow();
});
