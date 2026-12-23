import { expect, it } from "vitest";
import { marksOf, readAmount, signOf, writeAmount } from "./amount";

const languages = "en fr ar tr es de it pt nl pl ru uk hi bn id vi ja ko zh ur".split(" ");
const read = (typed: string[], language: string) => typed.map((text) => readAmount(text, marksOf(language)));

it("reads amounts from many countries", () => {
  const typed = ["12.5", "12,50", "1 250", "1.250,50", "1,250.50", "1,250", "0,250", "1.250", "١٢٫٥", "१२.५", "−3,5", "1’250.5", ".5", "1.000.000", "12,34,567", "1 250 000,75"];
  expect(read(typed, "en")).toEqual([12.5, 12.5, 1250, 1250.5, 1250.5, 1250, 0.25, 1.25, 12.5, 12.5, -3.5, 1250.5, 0.5, 1000000, 1234567, 1250000.75]);
  for (const nonsense of ["", "abc", "--1", "1-2", "£5", "1.5.2", "1,234,56", "12 50", "1.234.56", "1 234 5", "1,234.567.8", ",", "..5"]) expect(readAmount(nonsense), nonsense).toBeUndefined();
});
it("takes the point and the comma the way the language does", () => {
  expect(read(["1.250", "1,250", "12,50", "12.50", "0.250", "1.2345", "2.5"], "de")).toEqual([1250, 1.25, 12.5, 12.5, 0.25, 1.2345, 2.5]);
  // Where a space groups thousands, a point can only stand before the decimals.
  expect(read(["1.250", "1,250", "1 250"], "fr")).toEqual([1.25, 1.25, 1250]);
  expect(read(["1.250", "1,250"], "ar")).toEqual([1.25, 1250]);
});
it("follows key by key", () => {
  const keys = (text: string, language: string) => Array.from(text, (_, index) => readAmount(text.slice(0, index + 1), marksOf(language)));
  expect(keys("12.50", "en")).toEqual([1, 12, 12, 12.5, 12.5]);
  expect(keys("1.250,5", "de")).toEqual([1, 1, 1.2, 1.25, 1250, 1250, 1250.5]);
});
it("writes them so that they read back the same, in every language", () => {
  for (const language of languages) for (const value of [0, 1.25, 1250, 1234.5, 1.125, 1250.125, -0.000001, 999999999.99]) expect(readAmount(writeAmount(value, 2, marksOf(language)), marksOf(language)), `${value} in ${language}`).toBe(value);
  expect([writeAmount(0.8, 2), writeAmount(15, 2), writeAmount(0.125, 2), writeAmount(12.5, 2, marksOf("de"))]).toEqual(["0.80", "15", "0.125", "12,50"]);
});
it("puts the sign of the currency on its side", () => {
  expect([signOf("GBP", "en-GB"), signOf("EUR", "de-DE"), signOf("JPY", "en-GB")]).toEqual([
    { before: "£", after: "", digits: 2 },
    { before: "", after: "€", digits: 2 },
    { before: "¥", after: "", digits: 0 },
  ]);
});
