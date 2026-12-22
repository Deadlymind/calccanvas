import { expect, it } from "vitest";
import { settleTexts } from "./project";
import { fromTemplate } from "./templates";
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

it("compares in the coins of another currency too", () => {
  expect(judge({ ...castle, currency: "JPY" }, party)).toEqual({ total: 156n, difference: 0n, lost: false });
});
