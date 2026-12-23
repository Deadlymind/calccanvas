import { expect, it } from "vitest";
import { quotes } from "./kit";
import { settleTexts } from "./project";
import { fromTemplate, totalOf } from "./templates";
import { judge } from "./trials";

const castle = settleTexts(fromTemplate("castle"), "en");
const [party] = castle.trials;

it("notices what a change of prices does to a kept order", () => {
  expect(judge(castle, party)).toEqual({ total: 15600n, difference: 0n, lost: false });
  const dearer = { ...castle, own: castle.own.map((line) => (line.key === "helpers" ? { ...line, rate: 40 } : line)) };
  // Five pounds more for the helper, and the weekend share of that.
  expect(judge(dearer, party).difference).toBe(600n);
  expect(judge({ ...castle, own: [{ key: "x", name: "X", rate: 0, formula: "1 / 0" }] }, party)).toMatchObject({ lost: true });
  expect(judge(castle, { name: "New", answers: {} }).difference).toBeUndefined();
});

it("judges an order as of the day it was kept, because dates come closer", () => {
  const shirts = settleTexts(fromTemplate("shirts"), "en");
  const day = Date.parse("2027-06-01") / 86_400_000;
  // Needed in 14 days: no express order. A week later there are only 7 left, and nobody has changed a price.
  const answers = { ...quotes.begin(shirts), needed: "2027-06-15" };
  const kept = { name: "Club", answers, expected: totalOf(shirts, answers, day), day };
  expect(judge(shirts, kept)).toMatchObject({ difference: 0n });
  expect(judge(shirts, kept, day + 7).difference).toBeGreaterThan(0n);
  // The change of a price still shows.
  expect(judge({ ...shirts, fee: shirts.fee + 5 }, kept).difference).toBe(500n);
});

it("compares in the coins of another currency too", () => {
  expect(judge({ ...castle, currency: "JPY" }, party)).toEqual({ total: 156n, difference: 0n, lost: false });
});
