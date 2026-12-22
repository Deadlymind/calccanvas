import { expect, it } from "vitest";
import { readAmount, signOf, writeAmount } from "./amount";

it("reads amounts from many countries", () => {
  const typed = ["12.5", "12,50", "1 250", "1.250,50", "1,250.50", "1,250", "0,250", "1.250", "١٢٫٥", "१२.५", "−3,5", "1’250.5", ".5", "1.000.000"];
  expect(typed.map(readAmount)).toEqual([12.5, 12.5, 1250, 1250.5, 1250.5, 1250, 0.25, 1.25, 12.5, 12.5, -3.5, 1250.5, 0.5, 1000000]);
  for (const nonsense of ["", "abc", "--1", "1-2", "£5"]) expect(readAmount(nonsense)).toBeUndefined();
});
it("writes them so that they read back the same", () => {
  for (const value of [0, 1234.5, -0.000001, 999999999.99]) expect(readAmount(writeAmount(value))).toBe(value);
});
it("puts the sign of the currency on its side", () => {
  expect([signOf("GBP", "en-GB"), signOf("EUR", "de-DE")]).toEqual([{ before: "£", after: "" }, { before: "", after: "€" }]);
});
