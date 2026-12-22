import { expect, it } from "vitest";
import { math } from "./kit";

const { from, plain, whole, step } = math;

it("adds and multiplies without rounding errors", () => {
  expect(plain(math.add(from(0.1), from(0.2)))).toBe("0.3");
  expect(plain(math.times(from("1.005"), from(100)))).toBe("100.5");
  expect(math.compare(math.times(math.over(from(1), from(3)), from(3)), from(1))).toBe(0);
});

it("reads numbers the way JavaScript and people write them", () => {
  expect([1e-7, 1e21, -0.5, "12.", ".5"].map((value) => plain(from(value), 8))).toEqual(["0.0000001", "1000000000000000000000", "-0.5", "12", "0.5"]);
  for (const nonsense of ["", ".", "1,5", "abc", "1e999"]) expect(() => from(nonsense)).toThrow("That is not a number.");
});

it("rounds halves away from zero, up and down in both directions", () => {
  expect(["2.5", "-2.5", "2.4999"].map((value) => whole(from(value)))).toEqual([3n, -3n, 2n]);
  expect(["2.1", "-2.1", "3"].map((value) => whole(from(value), "up"))).toEqual([3n, -2n, 3n]);
  expect(["2.9", "-2.1", "-3"].map((value) => whole(from(value), "down"))).toEqual([2n, -3n, -3n]);
  expect([step(from(13), from(5), "up"), step(from("12.345"), from("0.05"))].map((value) => plain(value))).toEqual(["15", "12.35"]);
});
