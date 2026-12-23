// From answers to a quote: which questions are asked, what each one costs, and
// what is added or taken off at the end.
//
// The exported calculator carries the source of this function, so nothing in
// it may refer to anything outside of it. See src/widget/export.ts.
import type { Answers, Config, Own, Question } from "./config";
import type { FormulaKit, Node, Parsed, Scope, Slip, Value } from "./formula";
import type { MathKit, Num } from "./number";

/** Amounts are whole numbers of the smallest coin, so that nothing gets lost. */
export type Line = {
  key: string;
  from: "question" | "fee" | "own";
  amount: bigint;
  /** This amount stands on a formula that fails, so nobody may read it. */
  lost?: boolean;
};
export type Fault = { where: string; slip: Slip };
export type Quote = {
  lines: Line[];
  /** What is taken off beyond the price. It is not paid out. */
  floor: bigint;
  subtotal: bigint;
  discount: bigint;
  /** What the minimum order adds. */
  topUp: bigint;
  tax: bigint;
  total: bigint;
  deposit: bigint;
  balance: bigint;
  faults: Fault[];
};
export type Note = (node: Node, value: Value) => void;
/** One line of the written quote. No amount means that the line only says something. */
export type Row = {
  key: string;
  name: string;
  detail?: string;
  amount?: string;
  /** The amount in the smallest coin, on every line that the total is made of. */
  coins?: bigint;
  /** So many times this price is the amount. The answer without its price is `answer`. */
  times?: { count: Num; price: Num; answer: string };
};
/** When a formula fails, the total is a question mark and there are no sums. */
export type Written = { quote: Quote; items: Row[]; sums: Row[]; after: Row[]; total: string };
export type QuoteWords = Record<"fee" | "included" | "yes" | "floor" | "discount" | "minimum" | "minimumNote" | "subtotal" | "tax" | "taxed" | "deposit" | "balance", string>;
export type TellWords = QuoteWords & Record<"total" | "fault", string>;
type Place = { at: number; to: number };

export function createQuote(math: MathKit, formula: FormulaKit) {
  /** "hours → children → hours", from the steps "=hours", "?children" and "=hours". */
  const round = (steps: readonly string[]): string =>
    steps
      .map((step) => step.slice(1))
      .filter((name, index, all) => index === all.length - 1 || name !== all[index + 1])
      .concat(steps.every((step) => step.slice(1) === steps[0].slice(1)) ? steps[0].slice(1) : [])
      .join(" → ");
  const known = new Map<string, Parsed | Error>();
  /** Reads a formula once and remembers it, mistakes included. */
  const parsed = (source: string): Parsed => {
    let found = known.get(source);
    if (!found) {
      try {
        found = formula.parse(source);
      } catch (error) {
        found = error as Error;
      }
      if (known.size > 500) known.clear();
      known.set(source, found);
    }
    if (found instanceof Error) throw found;
    return found;
  };

  const places = new Map<string, number>();
  /** How many decimals a currency has: 2 for euros, 0 for yen, 3 for Tunisian dinars. */
  const digitsOf = (currency: string): number => {
    const digits = places.get(currency) ?? new Intl.NumberFormat("en-US", { style: "currency", currency }).resolvedOptions().maximumFractionDigits ?? 2;
    places.set(currency, digits);
    return digits;
  };
  const styleOf = (currency: string, locale: string, most?: number) => new Intl.NumberFormat(locale, { style: "currency", currency, currencyDisplay: "narrowSymbol", ...(most === undefined ? {} : { maximumFractionDigits: most }) });
  /** A real minus, and in Arabic a mark that keeps the letters and the sign of “UK£” together. */
  const tidy = (text: string): string => `${text.replace("-", "−")}${text.includes("\u200f") && /\p{L}\p{Sc}$/u.test(text) ? "\u200e" : ""}`;
  /** Writes amounts, in the smallest coin, the way a country writes them. */
  const moneyOf = (currency: string, locale = "en-US") => {
    const style = styleOf(currency, locale);
    const digits = digitsOf(currency);
    return (amount: bigint): string => {
      const size = String(amount < 0n ? -amount : amount).padStart(digits + 1, "0");
      const text = digits ? `${size.slice(0, -digits)}.${size.slice(-digits)}` : size;
      return tidy(style.format(`${amount < 0n ? "-" : ""}${text}` as Intl.StringNumericLiteral));
    };
  };
  /** Writes the price of one piece, which may have more decimals than a coin. */
  const priceOf = (currency: string, locale = "en-US") => {
    const style = styleOf(currency, locale, 6);
    return (value: Num): string => tidy(style.format(math.plain(value) as Intl.StringNumericLiteral));
  };
  /** What was answered, in words, or nothing when there is nothing to put on a quote. A zero is worth saying where it is why a price fails. */
  const chosen = (config: Config, question: Question, answers: Answers, zero = question.way === "none"): string | undefined => {
    const answer = settle(question, answers[question.key]);
    if (question.kind === "switch") return answer ? "" : undefined;
    if (isChoice(question)) return question.options.find((option) => option.key === answer)?.name;
    const locale = config.locale ?? "en-US";
    if (question.kind === "date") return answer ? new Intl.DateTimeFormat(locale, { dateStyle: "full", timeZone: "UTC" }).format(Date.parse(String(answer))) : undefined;
    if (!answer && !zero) return undefined;
    return `${new Intl.NumberFormat(locale, { maximumFractionDigits: 6 }).format(Number(answer))} ${question.unit}`.trim();
  };

  const isNumber = (question: Question) => /^(slider|stepper|number)$/.test(question.kind);
  const isChoice = (question: Question) => /^(list|pictures)$/.test(question.kind);

  /** The nearest answer that a question allows. */
  const settle = (question: Question, answer: unknown): number | boolean | string => {
    if (question.kind === "switch") return answer === true;
    if (question.kind === "date") return typeof answer === "string" && formula.dayOf(answer) !== undefined ? answer : "";
    if (isChoice(question)) return question.options.some((option) => option.key === answer) ? String(answer) : "";
    const typed = typeof answer === "number" || typeof answer === "string" ? Number(answer) : Number.NaN;
    const [low, high, size] = [question.min, question.max, question.step].map(math.from);
    if (!Number.isFinite(typed) || (typeof answer === "string" && !answer.trim())) return question.min;
    if (typed >= question.max) return question.max;
    if (typed <= question.min) return question.min;
    const snapped = math.add(low, math.step(math.less(math.from(typed), low), size));
    return Number(math.plain(math.compare(snapped, high) > 0 ? math.less(snapped, size) : snapped, 9));
  };
  /** One possible answer for every question. Where there is none yet, it is the one the question begins with. */
  const fit = (config: Config, answers: Answers): Answers => Object.fromEntries(config.questions.map((question) => [question.key, settle(question, answers[question.key] ?? question.start)]));
  const begin = (config: Config): Answers => fit(config, {});

  /** Opens the books on one set of answers. Everything is worked out when it is asked for. */
  const open = (config: Config, answers: Answers, today: number) => {
    const coin = math.make(10n ** BigInt(digitsOf(config.currency)));
    const coins = (value: Num): bigint => math.whole(math.times(value, coin));
    const back = (amount: bigint): Num => math.over(math.make(amount), coin);
    const share = (amount: bigint, percent: number): bigint => math.whole(math.times(math.make(amount), math.over(math.from(percent), math.make(100n))));

    const faults: Fault[] = [];
    // How often something has failed, or has been read that stands on a failure.
    let harm = 0;
    const shaky = new Set<string>();
    let unsure = false;
    /** Works a step out once. A step that stands on a failure stays doubtful for everybody who asks for it. */
    const remember = <T>(memory: Map<string, T>, key: string, step: string, work: () => T): T => {
      const before = memory.get(key);
      if (before !== undefined) {
        if (shaky.has(step)) harm += 1;
        return before;
      }
      const calm = harm;
      const result = work();
      memory.set(key, result);
      if (harm > calm) shaky.add(step);
      return result;
    };
    const visible = new Map<string, boolean>();
    const costs = new Map<string, bigint>();
    const busy: string[] = [];
    const find = (name: string) => config.questions.find((question) => question.key === name);

    /** Notes a mistake and carries on with something harmless. */
    const attempt = <T>(where: string, work: () => T, otherwise: T): T => {
      try {
        return work();
      } catch (error) {
        if (!(error instanceof Error) || !("at" in error)) throw error;
        faults.push({ where, slip: error as Slip });
        harm += 1;
        return otherwise;
      }
    };
    /** Refuses to go round in circles. */
    const once = <T>(step: string, place: Place, work: () => T): T => {
      const seen = busy.indexOf(step);
      if (seen >= 0) throw formula.slip("This goes round in circles: {path}.", place, { path: round([...busy.slice(seen), step]) });
      busy.push(step);
      try {
        return work();
      } finally {
        busy.pop();
      }
    };
    const start: Place = { at: 0, to: 0 };

    const shows = (question: Question, place = start): boolean => {
      if (!question.showIf.trim()) return true;
      const step = `?${question.key}`;
      return remember(visible, question.key, step, () => once(step, place, () => attempt(`${question.key}.showIf`, () => formula.holds(formula.evaluate(parsed(question.showIf).node, scopeOf())), true)));
    };
    /** The answer, as formulas see it. A question that is not asked has no answer. */
    const answerOf = (question: Question, place = start): Value => {
      const there = shows(question, place);
      const answer = settle(question, answers[question.key]);
      if (question.kind === "switch") return there && answer === true;
      if (question.kind === "date") {
        const day = there ? formula.dayOf(String(answer)) : undefined;
        return day === undefined ? null : { day };
      }
      if (isChoice(question)) {
        const option = there ? question.options.find((one) => one.key === answer) : undefined;
        return option ? { words: [option.key, option.name] } : null;
      }
      return there ? math.from(Number(answer)) : math.zero;
    };
    const amountOf = (source: string, scope: Scope, note?: Note): Num => {
      const { node } = parsed(source);
      const value = formula.evaluate(node, scope, note);
      if (value === null) return math.zero;
      if (formula.isNumber(value)) return value;
      throw formula.slip(typeof value === "boolean" ? "This gives yes or no, not an amount. Write what it costs: if(…, 50, 0)." : "This gives no amount. Write what it costs, for example with price(…).", node);
    };
    const rateOf = (question: Question): Num => {
      if (!isChoice(question)) return math.from(question.rate);
      const answer = settle(question, answers[question.key]);
      return math.from(question.options.find((option) => option.key === answer)?.price ?? 0);
    };
    /** The steps of a volume price that this quantity has reached, the lowest first. */
    const reached = (question: Question, quantity: Num) => [
      { from: math.zero, rate: math.from(question.rate) },
      ...[...question.tiers]
        .sort((a, b) => a.from - b.from)
        .map((tier) => ({ from: math.from(tier.from), rate: math.from(tier.rate) }))
        .filter((tier) => math.compare(tier.from, quantity) < (question.above ? 0 : 1)),
    ];
    /** What one piece costs right now, where every piece costs the same. */
    const each = (question: Question): Num | undefined => {
      const quantity = answerOf(question);
      if (!formula.isNumber(quantity)) return undefined;
      if (question.way === "each") return rateOf(question);
      return question.way === "volume" && !question.above ? reached(question, quantity).pop()?.rate : undefined;
    };
    /** Volume prices: either every piece gets the price of its step, or only what lies above the step. */
    const volume = (question: Question, quantity: Num): Num => {
      const steps = reached(question, quantity);
      if (!question.above) return math.times(quantity, steps[steps.length - 1].rate);
      return steps.reduce((sum, step, index) => math.add(sum, math.times(step.rate, math.less(steps[index + 1]?.from ?? quantity, step.from))), math.zero);
    };
    const worth = (question: Question): Num => {
      const value = answerOf(question);
      if (question.way === "none" || value === null || value === false || !shows(question)) return math.zero;
      const rate = rateOf(question);
      if (question.way === "formula") return amountOf(question.formula, scopeOf(rate));
      if (!formula.isNumber(value)) return question.kind === "date" ? math.zero : rate;
      return question.way === "volume" ? volume(question, value) : math.times(rate, value);
    };
    /** What a question adds to the quote. */
    const costOf = (question: Question, place = start): bigint => {
      const step = `=${question.key}`;
      return remember(costs, question.key, step, () => once(step, place, () => attempt(`${question.key}.formula`, () => coins(worth(question)), 0n)));
    };
    /** What the names in a formula mean. "rate" and "subtotal" only exist where they make sense. */
    const scopeOf = (rate?: Num, subtotal?: bigint): Scope => ({
      today,
      value: (name, place) => {
        const question = find(name);
        if (question) return answerOf(question, place);
        if (name === "rate") return rate;
        if (name !== "subtotal") return undefined;
        if (subtotal === undefined) throw formula.slip("“subtotal” only works in lines of your own, because the questions are what it adds up.", place);
        if (unsure) harm += 1;
        return back(subtotal);
      },
      price: (name, place) => {
        const question = find(name);
        if (!question) throw formula.slip("There is no answer called “{name}”.", place, { name });
        return back(costOf(question, place));
      },
    });
    const ownScope = (line: Own, subtotal: bigint) => scopeOf(math.from(line.rate), subtotal);

    const quote = (): Quote => {
      faults.length = 0;
      harm = 0;
      unsure = false;
      for (const memory of [visible, costs, shaky]) memory.clear();
      const lines: Line[] = [];
      /** Notes a line, and whether something it is made of has failed. */
      const enter = (key: string, from: Line["from"], work: () => bigint) => {
        const calm = harm;
        const amount = work();
        const lost = harm > calm;
        lines.push({ key, from, amount, ...(lost ? { lost } : {}) });
        if (lost) unsure = true;
        return amount;
      };
      for (const question of config.questions) if (shows(question)) enter(question.key, "question", () => costOf(question));
      const fee = coins(math.from(config.fee));
      if (fee) enter("", "fee", () => fee);
      let subtotal = lines.reduce((sum, line) => sum + line.amount, 0n);
      for (const line of config.own) subtotal += enter(line.key, "own", () => attempt(`${line.key}.own`, () => coins(amountOf(line.formula, ownScope(line, subtotal))), 0n));
      // More can be taken off than there is. Nobody gets money back, and the receipt says so.
      const floor = subtotal < 0n ? -subtotal : 0n;
      subtotal += floor;
      const discount = subtotal >= coins(math.from(config.threshold)) ? share(subtotal, config.discount) : 0n;
      const minimum = coins(math.from(config.minimum));
      const topUp = minimum > subtotal - discount ? minimum - (subtotal - discount) : 0n;
      const net = subtotal - discount + topUp;
      // Tax that is already in the price is the part p / (100 + p) of it.
      const tax = config.taxed ? math.whole(math.times(math.make(net), math.over(math.from(config.tax), math.add(math.from(config.tax), math.make(100n))))) : share(net, config.tax);
      const total = config.taxed ? net : net + tax;
      const deposit = share(total, config.deposit);
      return { lines, floor, subtotal, discount, topUp, tax, total, deposit, balance: total - deposit, faults: [...faults] };
    };
    /** One formula by itself, with a note of every part: that is what the brackets below a formula show. */
    const trace = (source: string, about: { rate?: Num; subtotal?: bigint }, note: Note): Value => formula.evaluate(parsed(source).node, scopeOf(about.rate, about.subtotal), note);

    return { quote, shows, answerOf, rateOf, costOf, each, trace };
  };

  /** The itemised quote in words, for the screen, for paper and for a message. */
  const write = (config: Config, answers: Answers, today: number, words: QuoteWords): Written => {
    const books = open(config, answers, today);
    const quote = books.quote();
    const money = moneyOf(config.currency, config.locale);
    const each = priceOf(config.currency, config.locale);
    const percent = (value: number) => new Intl.NumberFormat(config.locale, { maximumFractionDigits: 6 }).format(value);
    const fill = (text: string, name: string, value: string) => text.replace(`{${name}}`, () => value);
    /** An amount that belongs to the total. What cannot be worked out is not free of charge. */
    const priced = (coins: bigint, lost = false, nothing = money(0n)) => (lost ? { amount: "?" } : { amount: coins ? money(coins) : nothing, coins });
    const items = quote.lines.flatMap((line): Row[] => {
      if (line.from === "fee") return [{ key: "fee", name: words.fee, ...priced(line.amount) }];
      if (line.from === "own") return line.amount || line.lost ? [{ key: `own-${line.key}`, name: config.own.find((one) => one.key === line.key)?.name ?? "", ...priced(line.amount, line.lost) }] : [];
      const question = config.questions.find((one) => one.key === line.key);
      const answer = question && chosen(config, question, answers, question.way === "none" || line.lost);
      if (!question || (answer === undefined && !line.amount && !line.lost)) return [];
      if (question.way === "none") return [{ key: question.key, name: question.name, detail: answer || words.yes }];
      const price = books.each(question);
      const count = books.answerOf(question);
      const times = price?.n && answer && formula.isNumber(count) ? { count, price, answer } : undefined;
      return [{ key: question.key, name: question.name, detail: times ? `${answer} × ${each(times.price)}` : answer, ...priced(line.amount, line.lost, words.included), ...(times ? { times } : {}) }];
    });
    // A sum of something unknown is unknown, and half a total is a wrong one.
    if (quote.faults.length) return { quote, items, sums: [], after: [], total: "?" };
    if (quote.floor) items.push({ key: "floor", name: words.floor, ...priced(quote.floor) });
    const sums: Row[] = [];
    if (quote.discount) sums.push({ key: "discount", name: fill(words.discount, "rate", percent(config.discount)), ...priced(-quote.discount) });
    if (quote.topUp) sums.push({ key: "minimum", name: words.minimum, detail: fill(words.minimumNote, "amount", money(quote.subtotal - quote.discount + quote.topUp)), ...priced(quote.topUp) });
    if (quote.tax && !config.taxed) sums.push({ key: "tax", name: fill(words.tax, "rate", percent(config.tax)), amount: money(quote.tax) });
    if (sums.length) sums.unshift({ key: "subtotal", name: words.subtotal, amount: money(quote.subtotal) });
    const after: Row[] = [];
    if (quote.tax && config.taxed) after.push({ key: "taxed", name: fill(words.taxed, "rate", percent(config.tax)), amount: money(quote.tax) });
    if (config.deposit) after.push({ key: "deposit", name: fill(words.deposit, "rate", percent(config.deposit)), amount: money(quote.deposit) }, { key: "balance", name: words.balance, amount: money(quote.balance) });
    return { quote, items, sums, after, total: money(quote.total) };
  };

  /** A name and what belongs to it. After "Which castle?" no colon is needed. */
  const join = (name: string, rest: string): string => (rest && name.trim() ? `${name}${/[:?!…。：？！؟]\s*$/.test(name) ? " " : ": "}${rest}` : name || rest);
  const lineOf = ({ name, detail, amount }: Row): string => join(name, [detail, amount].filter(Boolean).join(", "));
  /** The whole estimate as a text, for the clipboard and for messages. */
  const tell = (config: Config, answers: Answers, today: number, words: TellWords): string => {
    const { quote, items, sums, after, total } = write(config, answers, today, words);
    return [config.title, "", ...items.map(lineOf), ...sums.map(lineOf), join(words.total, quote.faults.length ? words.fault : total), ...after.map(lineOf), ...(config.footer ? ["", config.footer] : [])].join("\n");
  };

  /**
   * The address that opens a mail with the estimate in it. Some systems open nothing at all when it is longer than
   * about 2000 characters, and a letter of another script takes six or nine of them. So a long estimate goes without
   * the single prices, and a very long one is cut, which `whole` tells.
   */
  const mailOf = (config: Config, answers: Answers, today: number, words: TellWords): { address: string; whole: boolean } => {
    const { quote, items, total } = write(config, answers, today, words);
    const head = `mailto:${encodeURIComponent(config.request.mail).replace("%40", "@")}?subject=${encodeURIComponent([...config.title].slice(0, 80).join(""))}&body=`;
    const addressOf = (text: string) => head + encodeURIComponent(text.replaceAll("\n", "\r\n"));
    const whole = addressOf(tell(config, answers, today, words));
    if (whole.length <= 1900) return { address: whole, whole: true };
    const end = join(words.total, quote.faults.length ? words.fault : total);
    const plain = items.map(({ name, times, detail, amount }) => join(name, times ? times.answer : (detail ?? amount ?? "")));
    for (let count = plain.length; ; count -= 1) {
      const address = addressOf([...plain.slice(0, count), ...(count < plain.length ? ["…"] : []), "", end].join("\n"));
      if (address.length <= 1900 || !count) return { address, whole: count === plain.length };
    }
  };

  return { open, begin, fit, settle, chosen, write, tell, mailOf, join, lineOf, moneyOf, priceOf, digitsOf, parsed, round, isChoice, isNumber };
}
export type QuoteKit = ReturnType<typeof createQuote>;
