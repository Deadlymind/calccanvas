// Orders that are kept to see what a change of prices does to them.
import type { Config, Trial } from "./config";
import { math, quotes, today } from "./kit";

export type Verdict = {
  total: bigint;
  /** By how much it differs from what was expected, if anything was. */
  difference?: bigint;
  /** A formula fails for this order, so it has no price. */
  lost: boolean;
};
export function judge(config: Config, trial: Trial, day = trial.day ?? today()): Verdict {
  const { total, faults } = quotes.open(config, quotes.fit(config, trial.answers), day).quote();
  if (faults.length) return { total, lost: true };
  if (trial.expected === undefined) return { total, lost: false };
  const expected = math.whole(math.times(math.from(trial.expected), math.make(10n ** BigInt(quotes.digitsOf(config.currency)))));
  return { total, difference: total - expected, lost: false };
}
