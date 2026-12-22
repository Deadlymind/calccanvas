import { expect, it } from "vitest";
import type { Config } from "./config";
import { endsOf, type Extremes, searchExtremes } from "./extremes";
import { quotes } from "./kit";
import { settleTexts } from "./project";
import { fromTemplate, templates } from "./templates";

const day = Date.parse("2027-06-01") / 86_400_000;
const search = (config: Config): Extremes => {
  const work = searchExtremes(config, day);
  for (let step = work.next(); ; step = work.next()) if (step.done) return step.value;
};
const castle = settleTexts(fromTemplate("castle"), "en");

it("finds the smallest and the largest order", () => {
  const { lowest, highest } = search(castle);
  const money = quotes.moneyOf("GBP", "en-GB");
  // The classic castle for up to three hours and one helper.
  expect(money(lowest?.total ?? 0n)).toBe("£130.00");
  expect(lowest?.answers).toMatchObject({ castle: "classic", hours: 2, popcorn: false, generator: false, weekend: false });
  // (165 + 7 × 15 + 30 + 0.80 × 40 + 45 + 4 × 35) × 1.2
  expect(money(highest?.total ?? 0n)).toBe("£620.40");
});

it("looks at both sides of a volume price, where more can cost less", () => {
  const { questions } = settleTexts(fromTemplate("shirts"), "en");
  expect(endsOf(questions[0], day)).toEqual([1, 1000, 24, 25, 99, 100, 249, 250]);
});

it("tries dates that make a difference", () => {
  const { questions } = settleTexts(fromTemplate("move"), "en");
  expect(endsOf(questions[5], day)).toEqual(["", "2027-06-01", "2027-06-02", "2027-06-05", "2027-09-01", "2027-09-04"]);
});

it("also comes to an end with more combinations than anybody could try", () => {
  const [hours] = castle.questions.filter((question) => question.key === "hours");
  const many = { ...templates.blank.config, questions: Array.from({ length: 30 }, (_, index) => ({ ...hours, key: `hours_${index}`, way: "each" as const, rate: index % 2 ? 3 : -1 })) };
  const { lowest, highest, tried } = search(many);
  expect(tried).toBeLessThan(3000);
  // Negative rates want ten hours, positive ones want two, and an order never costs less than nothing.
  expect([lowest?.total, highest?.total]).toEqual([0n, 42000n]);
});

it("leaves out answers that have no price", () => {
  const shared = (formula: string): Config => ({ ...templates.blank.config, currency: "GBP", questions: [{ ...castle.questions[1], key: "friends", min: 0, max: 5, step: 1, start: 2, way: "formula", formula }] });
  const { lowest, highest } = search(shared("100 / friends"));
  // With nobody to share the bill there is no price. Only the two ends are tried.
  expect([lowest?.total, highest?.total]).toEqual([2000n, 5000n]);
  expect(search(shared("100 / 0"))).toEqual({ tried: 3 });
});
