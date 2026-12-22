import type { Answers, Config } from "@/engine/config";
import { quotes, today } from "@/engine/kit";
import { wordsOf } from "./words";
import "./first-state.css";

/** What stands in the page until the calculator is drawn: the offer in plain words, with its real total. */
export function FirstState({ config, answers }: { config: Config; answers?: Answers }) {
  const words = wordsOf();
  const { items, sums, total } = quotes.write(config, quotes.fit(config, answers ?? {}), today(), words);
  return (
    <div className="first-state">
      <h2>{config.title}</h2>
      <p>{config.intro}</p>
      <ul>
        {[...items, ...sums].map((row) => (
          <li key={row.key}>
            <span>{[row.name, row.detail].filter(Boolean).join(", ")}</span>
            <span>{row.amount}</span>
          </li>
        ))}
        <li>
          <strong>{words.total}</strong>
          <strong>{total}</strong>
        </li>
      </ul>
    </div>
  );
}
