// The smallest and the largest order a visitor can put together. Prices are
// free formulas, so there is no way to read this off: it has to be tried.
import { type Answers, type Config, isChoice, isNumber, type Question } from "./config";
import { turnsOf } from "./examine";
import { quotes } from "./kit";

export type Extreme = { answers: Answers; total: bigint };
/** Answers without a price do not count, such as those that make a formula divide by zero. `lost` holds the first ones. */
export type Extremes = { lowest?: Extreme; highest?: Extreme; lost?: Answers; tried: number };

/** Up to this many combinations every single one is tried. */
const all = 3000;
/** Into so many parts the range of a number is cut when a dip or a peak is looked for in it. */
const parts = 40;
/** Where the finer search ends, for calculators with very many or very large numbers. */
const most = 12_000;

/** The answers worth trying: the ends of a question, and both sides of every step in its price. `turns` are the numbers that formulas compare it with. */
export function endsOf(question: Question, today: number, turns: readonly number[] = []): Answers[string][] {
  if (question.kind === "switch") return [false, true];
  if (isChoice(question.kind)) return question.options.map((option) => option.key);
  if (question.kind === "date") {
    const day = (number: number) => new Date(number * 86_400_000).toISOString().slice(0, 10);
    // Today, and a Wednesday and a Saturday both soon and far away. Day 0 was a Thursday.
    const next = (weekday: number, from: number) => from + ((weekday - (from + 3)) % 7 + 7) % 7;
    return ["", day(today), day(next(2, today + 1)), day(next(5, today + 1)), day(next(2, today + 90)), day(next(5, today + 90))];
  }
  const { min, max, step, tiers, way } = question;
  const between = [...(way === "volume" ? tiers.flatMap(({ from }) => [from - step, from]) : []), ...turns.flatMap((turn) => [turn - step, turn, turn + step])];
  return [...new Set([min, max, ...(min < 0 && max > 0 ? [0] : []), ...between.filter((value) => value > min && value < max)].map((value) => Number(quotes.settle(question, value))))];
}

/** Searches in small portions: after each one it hands back what it has, so that the page can breathe. */
export function* searchExtremes(config: Config, today: number, portion = 60): Generator<Extremes, Extremes> {
  const turns = turnsOf(config);
  const ends = config.questions.map((question) => ({ key: question.key, values: endsOf(question, today, turns.get(question.key)) }));
  const start = quotes.begin(config);
  const found: Extremes = { tried: 0 };
  const look = (answers: Answers): bigint | undefined => {
    const { total, faults } = quotes.open(config, answers, today).quote();
    found.tried += 1;
    if (faults.length) {
      found.lost ??= answers;
      return undefined;
    }
    if (!found.lowest || total < found.lowest.total) found.lowest = { answers, total };
    if (!found.highest || total > found.highest.total) found.highest = { answers, total };
    return total;
  };
  look(start);

  const combinations = ends.reduce((count, { values }) => Math.min(count * values.length, all + 1), 1);
  if (combinations <= all) {
    for (let number = 0; number < combinations; number += 1) {
      let rest = number;
      const answers: Answers = {};
      for (const { key, values } of ends) {
        answers[key] = values[rest % values.length];
        rest = Math.floor(rest / values.length);
      }
      look(answers);
      if (number % portion === portion - 1) yield { ...found };
    }
  } else {
    // Too many: improve one answer after the other until nothing gets better, from three different beginnings.
    const beginnings = [start, Object.fromEntries(ends.map(({ key, values }) => [key, values[0]])), Object.fromEntries(ends.map(({ key, values }) => [key, values[values.length - 1]]))];
    for (const wanted of [-1n, 1n]) {
      for (const beginning of beginnings) {
        let best = { answers: beginning, total: look(beginning) };
        for (let better = true; better; ) {
          better = false;
          for (const { key, values } of ends) {
            for (const value of values) {
              const answers = { ...best.answers, [key]: value };
              const total = look(answers);
              if (total === undefined || (best.total !== undefined && (total - best.total) * wanted <= 0n)) continue;
              best = { answers, total };
              better = true;
            }
            yield { ...found };
          }
        }
      }
    }
  }

  // Between its ends a price can have a dip or a peak. So one number after the other is moved through its whole
  // range, and then in smaller and smaller steps around the best place.
  for (const wanted of [-1n, 1n]) {
    for (let better = true; better && found.tried < most; ) {
      better = false;
      for (const question of config.questions.filter(({ kind }) => isNumber(kind))) {
        const { key, min, max, step } = question;
        for (let [low, high] = [min, max]; found.tried < most; ) {
          const best = wanted > 0n ? found.highest : found.lowest;
          if (!best) return { ...found };
          const hop = Math.max(step, (high - low) / parts);
          const tried = new Set<Answers[string]>([best.answers[key]]);
          for (let count = 0; low + count * hop <= high + step / 2; count += 1) {
            const value = quotes.settle(question, low + count * hop);
            if (tried.has(value)) continue;
            tried.add(value);
            const total = look({ ...best.answers, [key]: value });
            if (total !== undefined && (total - best.total) * wanted > 0n) better = true;
          }
          yield { ...found };
          if (hop <= step) break;
          const place = Number((wanted > 0n ? found.highest : found.lowest)?.answers[key]);
          [low, high] = [Math.max(min, place - hop), Math.min(max, place + hop)];
        }
      }
    }
  }
  return { ...found };
}
