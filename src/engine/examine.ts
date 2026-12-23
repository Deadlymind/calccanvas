// What the editor knows about formulas beyond working them out: mistakes that
// nobody has run into yet, a better word when a name is misspelt, renaming,
// conditions as plain rows, and the brackets that show how a result comes about.
import { type Config, isChoice, isNumber, type Question } from "./config";
import type { Node, Parsed, Slip, Token, Value } from "./formula";
import { formula, math, quotes } from "./kit";
import { bare } from "./names";
import type { Fault } from "./quote";

export type Problem = { where: string; text: string; values: Record<string, string>; at: number; to: number };
type Use = { where: string; source: string; wants: "amount" | "condition"; rate: boolean; subtotal: boolean };
type Sort = "number" | "truth" | "date" | { text: string } | { choice: Question };

/** Every formula of a calculator, and where it stands. */
function formulasOf(config: Config): Use[] {
  return [
    ...config.questions.flatMap((question): Use[] => [
      ...(question.showIf.trim() ? [{ where: `${question.key}.showIf`, source: question.showIf, wants: "condition" as const, rate: false, subtotal: false }] : []),
      ...(question.way === "formula" ? [{ where: `${question.key}.formula`, source: question.formula, wants: "amount" as const, rate: true, subtotal: false }] : []),
    ]),
    ...config.own.map((line): Use => ({ where: `${line.key}.own`, source: line.formula, wants: "amount", rate: true, subtotal: true })),
  ];
}

/** How many letters have to change to get from one word to the other. */
function distance(from: string, to: string): number {
  let row = Array.from({ length: to.length + 1 }, (_, index) => index);
  for (let i = 1; i <= from.length; i += 1) {
    const next = [i];
    for (let j = 1; j <= to.length; j += 1) next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (from[i - 1] === to[j - 1] ? 0 : 1));
    row = next;
  }
  return row[to.length];
}
/** Two words with the same long beginning, such as "childs" and "children". */
const related = (one: string, other: string): boolean => {
  let same = 0;
  while (same < one.length && one[same] === other[same]) same += 1;
  return same === one.length || same === other.length || (same > 3 && same * 2 >= Math.max(one.length, other.length));
};
/** "groesse" and "größe" are the same word. */
const folded = (word: string): string => bare(word).replaceAll("ß", "ss").replace(/([aou])e/g, "$1");
/** "gäste" for anzahl_der_gaste: one of the words that a name is made of. */
const inside = (word: string, name: string): boolean => name.split("_").map(folded).includes(folded(word));
const nearest = (word: string, list: readonly string[]): string | undefined =>
  list
    .map((one) => ({ one, far: Math.min(distance(word, one), related(word, one) || inside(word, one) ? 1 : Number.POSITIVE_INFINITY, folded(word) === folded(one) ? 0 : Number.POSITIVE_INFINITY) }))
    .filter(({ one, far }) => far <= Math.max(1, Math.floor(one.length / 3)))
    .sort((a, b) => a.far - b.far)[0]?.one;

/** The question whose title somebody wrote into a formula, such as "Extra hours" instead of extra_hours. */
function titled(source: string, place: number, config: Config): { key: string; at: number; to: number } | undefined {
  const pieces = [...source.matchAll(/[\p{L}\p{M}\p{N}_]+/gu)].map(({ 0: text, index }) => ({ text: bare(text), at: index, to: index + text.length }));
  const titles = config.questions.map(({ key, name }) => ({ key, words: bare(name).split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean) })).sort((a, b) => b.words.length - a.words.length);
  for (const [first, { at }] of pieces.entries())
    for (const { key, words } of titles) {
      const last = pieces[first + words.length - 1];
      const reaches = last && at <= place && last.to >= place;
      if (words.length > 1 && reaches && words.every((word, index) => pieces[first + index].text === word) && !/[^\p{L}\p{M}\p{N}\s]/u.test(source.slice(at, last.to))) return { key, at, to: last.to };
    }
  return undefined;
}

/** The first mistake in one formula, or nothing. Looks at every branch, not only at the one in use. */
export function examine(use: Use, config: Config): Problem | undefined {
  const { where, source, wants } = use;
  const names = config.questions.map((question) => question.key);
  const wrong = (text: string, { at, to }: { at: number; to: number }, values: Record<string, string> = {}) => formula.slip(text, { at, to }, values);
  const unknown = (name: string, place: Node) => {
    if (config.questions.some((question) => question.options.some((option) => [option.key, bare(option.name)].includes(bare(name))))) return wrong("“{name}” is an option, so it needs quotation marks: \"{name}\".", place, { name });
    const guess = nearest(name, names);
    return guess ? wrong("There is no answer called “{name}”. Did you mean “{guess}”?", place, { name, guess }) : wrong("There is no answer called “{name}”.", place, { name });
  };
  const sorts = new Map<Node, Sort>();
  /** What a part is. Each one is looked at once, however many others ask about it. */
  const look = (part: Node): Sort => {
    const sort = sorts.get(part) ?? sortOf(part);
    sorts.set(part, sort);
    return sort;
  };
  /** What a part can turn out to be: both ends of an "if", or the part itself. */
  const ends = (part: Node): Node[] => {
    look(part);
    if (part.type === "group") return ends(part.inner);
    return part.type === "call" && part.name === "if" ? [...ends(part.args[1]), ...ends(part.args[2])] : [part];
  };
  const amount = (whole: Node): "number" => {
    for (const part of ends(whole)) {
      const sort = look(part);
      if (sort === "number" || sort === "truth") continue;
      if (sort === "date") {
        const name = part.type === "name" ? part.name : "date";
        throw wrong("“{name}” is a date, not a number. Use weekend({name}), weekday({name}), month({name}) or daysuntil({name}).", part, { name });
      }
      if ("choice" in sort) throw wrong("“{name}” is a choice, not a number. Use price({name}) for what it costs.", part, { name: sort.choice.key });
      throw wrong("“{text}” is a word, not a number.", part, { text: sort.text });
    }
    return "number";
  };
  const compare = (part: Node & { type: "pair" }): "truth" => {
    for (const left of ends(part.left)) for (const right of ends(part.right)) match(part, look(left), look(right));
    return "truth";
  };
  const match = (part: Node & { type: "pair" }, left: Sort, right: Sort): void => {
    const plain = (sort: Sort) => sort === "number" || sort === "truth";
    if (plain(left) && plain(right)) return;
    const word = typeof left === "object" && "text" in left ? left.text : typeof right === "object" && "text" in right ? right.text : undefined;
    const choice = typeof left === "object" && "choice" in left ? left.choice : typeof right === "object" && "choice" in right ? right.choice : undefined;
    if (left === "date" || right === "date") {
      if (left === right || (word !== undefined && formula.dayOf(word) !== undefined)) return;
      throw wrong("Compare a date with another date, written like “2027-06-30”.", part);
    }
    if (choice && word === undefined && !(typeof left === "object" && typeof right === "object")) throw wrong("“{name}” is a choice. Compare it with one of its options: {options}.", part, { name: choice.key, options: optionsOf(choice) });
    if (!choice && (plain(left) || plain(right))) throw wrong("These two cannot be compared.", part);
    if (part.sign !== "=" && part.sign !== "!=") throw wrong("A choice can only be compared with = or !=.", part);
    if (choice && word !== undefined && !choice.options.some((option) => [option.key, option.name].some((one) => one.trim().toLowerCase() === word.trim().toLowerCase())))
      throw wrong("“{name}” has no option called “{option}”. It has: {options}.", part, { name: choice.key, option: word, options: optionsOf(choice) });
  };
  const sortOf = (part: Node): Sort => {
    switch (part.type) {
      case "number":
        return "number";
      case "text":
        return { text: part.text };
      case "group":
        return look(part.inner);
      case "minus":
      case "percent":
        return amount(part.inner);
      case "not":
        look(part.inner);
        return "truth";
      case "name": {
        const question = config.questions.find((one) => one.key === part.name);
        if (question) return isChoice(question.kind) ? { choice: question } : question.kind === "date" ? "date" : question.kind === "switch" ? "truth" : "number";
        if (part.name === "true" || part.name === "false") return "truth";
        if (part.name === "rate" && use.rate) return "number";
        if (part.name === "subtotal") {
          if (use.subtotal) return "number";
          throw wrong("“subtotal” only works in lines of your own, because the questions are what it adds up.", part);
        }
        throw unknown(part.name, part);
      }
      case "call": {
        const { name, args } = part;
        if (name === "if") {
          look(args[0]);
          look(args[2]);
          return look(args[1]);
        }
        if (name === "price") {
          const [target] = args;
          if (target.type !== "name") throw wrong("“{name}” works like this: {example}.", part, { name, example: formula.functions.price.example });
          if (!names.includes(target.name)) throw unknown(target.name, target);
          return "number";
        }
        if (Object.hasOwn({ weekend: 1, weekday: 1, month: 1, daysuntil: 1 }, name)) {
          for (const sort of ends(args[0]).map(look))
            if (sort !== "date" && !(typeof sort === "object" && "text" in sort && formula.dayOf(sort.text) !== undefined)) throw wrong("“{name}” needs a date, for example the answer to a date question.", part, { name });
          return name === "weekend" ? "truth" : "number";
        }
        for (const one of args) amount(one);
        return "number";
      }
      case "pair": {
        if (part.sign === "and" || part.sign === "or") {
          look(part.left);
          look(part.right);
          return "truth";
        }
        if (!"+-*/".includes(part.sign)) return compare(part);
        amount(part.left);
        amount(part.right);
        if (part.sign === "/" && part.right.type === "number" && part.right.num.n === 0n) throw wrong("This divides by zero.", part);
        return "number";
      }
    }
  };
  try {
    const { node } = quotes.parsed(source);
    look(node);
    if (wants === "amount") {
      amount(node);
      const answer = ends(node).find((part) => look(part) === "truth");
      if (answer) throw wrong("This gives yes or no, not an amount. Write what it costs: if(…, 50, 0).", answer);
    }
    return undefined;
  } catch (error) {
    const { message, values, at, to } = error as Slip;
    if (!values) throw error;
    // Several words in a row may be the title of a question.
    const title = titled(source, at, config);
    if (title) return { where, text: "In formulas this answer is called “{name}”, in one word.", values: { name: title.key }, at: title.at, to: title.to };
    return { where, text: message, values, at, to };
  }
}

/** Something a formula may well mean, and more often does not. It counts as it stands, and the editor asks. */
export function doubt({ where, source }: Use, config: Config): Problem | undefined {
  let parsed: Parsed;
  try {
    parsed = quotes.parsed(source);
  } catch {
    return undefined;
  }
  const { tokens, node } = parsed;
  const doubts: Problem[] = [];
  const ask = (text: string, { at, to }: { at: number; to: number }, values: Record<string, string>) => doubts.push({ where, text, values, at, to });
  const shown = ({ at, to }: { at: number; to: number }) => source.slice(at, to);
  // Where a point groups thousands, 1.250 is more often a thousand than a little more than one.
  const group = new Intl.NumberFormat(config.locale).formatToParts(1_234_567).find((part) => part.type === "group")?.value;
  const thousand = group === "." ? tokens.find((token) => token.kind === "number" && /^[1-9]\d{0,2}\.\d{3}$/.test(token.text)) : undefined;
  if (thousand) ask("“{text}” counts as {small}, because a point stands before the decimals. For a thousand write {large}.", thousand, { text: thousand.text, small: math.plain(math.from(thousand.text)), large: thousand.text.replace(".", "") });
  /** Made of numbers and percents alone, such as 1 + 10%. */
  const fixed = (part: Node): boolean => part.type === "number" || part.type === "percent" || (part.type === "group" && fixed(part.inner)) || (part.type === "pair" && "+-*/".includes(part.sign) && fixed(part.left) && fixed(part.right));
  const look = (part: Node): void => {
    if (part.type === "pair") {
      const { left, right, sign } = part;
      if ((sign === "+" || sign === "-") && right.type === "percent" && !fixed(left)) {
        const before = left.type === "pair" && "+-".includes(left.sign) ? `(${shown(left)})` : shown(left);
        ask("“{text}” alone is a very small number: 10% is 0.1. For a share of what stands before it, write {example}.", right, { text: shown(right), example: `${before} * (1 ${sign} ${shown(right)})` });
      }
      look(left);
      look(right);
    } else if (part.type === "call") {
      // An "if" always has three values, so a decimal comma in it is a mistake that has been found already.
      const comma = part.name === "if" ? -1 : tokens.findIndex((token, index) => formula.tight(tokens, index) && part.args.some((one, place) => place > 0 && part.args[place - 1].to <= token.at && token.to <= one.at));
      if (comma > 0) {
        const place = { at: tokens[comma - 1].at, to: tokens[comma + 1].to };
        ask("“{text}” counts as two values. For one number write {number}, for two put a space after the comma.", place, { text: shown(place), number: shown(place).replace(",", ".") });
      }
      part.args.forEach(look);
    } else if ("inner" in part) look(part.inner);
  };
  look(node);
  return doubts[0];
}
/** Every doubt about the formulas of a calculator. */
export const doubtsOf = (config: Config): Problem[] => formulasOf(config).flatMap((use) => doubt(use, config) ?? []);

/** The numbers that formulas compare each answer with, or take from it: that is where a price may turn. */
export function turnsOf(config: Config): Map<string, number[]> {
  const turns = new Map<string, Set<number>>();
  for (const { source } of formulasOf(config)) {
    const names = new Set<string>();
    const numbers = new Set<number>();
    // What only multiplies, or is the outcome of an "if", is no turning point.
    const visit = (node: Node, counts: boolean): void => {
      if (node.type === "number") {
        if (counts) numbers.add(Number(math.plain(node.num, 9)));
      } else if (node.type === "name") names.add(node.name);
      else if (node.type === "pair") for (const side of [node.left, node.right]) visit(side, node.sign !== "*" && node.sign !== "/");
      else if (node.type === "call") node.args.forEach((one, index) => visit(one, node.name === "min" || node.name === "max" || (node.name !== "if" && index === 0)));
      else if ("inner" in node) visit(node.inner, counts && node.type !== "percent");
    };
    try {
      visit(quotes.parsed(source).node, false);
    } catch {
      continue;
    }
    for (const name of names) turns.set(name, new Set([...(turns.get(name) ?? []), ...numbers]));
  }
  // Too many of them would make too many combinations.
  return new Map([...turns].map(([name, numbers]) => [name, [...numbers].slice(0, 6)]));
}
const optionsOf = (question: Question) => question.options.map((option) => `“${option.key}”`).join(", ");

/** What a formula reads: "?name" for an answer, "=name" for a price. */
function needs(node: Node, found: { step: string; place: Node }[] = []): { step: string; place: Node }[] {
  if (node.type === "name") found.push({ step: `?${node.name}`, place: node });
  else if (node.type === "call") {
    if (node.name === "price" && node.args[0]?.type === "name") found.push({ step: `=${node.args[0].name}`, place: node.args[0] });
    else for (const one of node.args) needs(one, found);
  } else if (node.type === "pair") {
    needs(node.left, found);
    needs(node.right, found);
  } else if ("inner" in node) needs(node.inner, found);
  return found;
}

/** Mistakes that only certain answers bring out, such as dividing by zero. */
export const faultsOf = (faults: readonly Fault[]): Problem[] => faults.map(({ where, slip: { message, values, at, to } }) => ({ where, text: message, values, at, to }));

/** Everything that is wrong with the formulas of a calculator. */
export function problemsOf(config: Config): Problem[] {
  const uses = formulasOf(config);
  const problems = uses.flatMap((use) => examine(use, config) ?? []);
  const broken = new Set(problems.map((problem) => problem.where));
  // A price needs its question to be asked, which may need other answers, and so on.
  const reads = new Map<string, { step: string; where: string; at: number; to: number }[]>();
  for (const { key, showIf, way, formula: source } of config.questions) {
    const list = (where: string, text: string) => (broken.has(where) ? [] : needs(quotes.parsed(text).node).map(({ step, place }) => ({ step, where, at: place.at, to: place.to })));
    const asked = showIf.trim() ? [{ step: `?${key}`, where: `${key}.showIf`, at: 0, to: showIf.length }] : [];
    reads.set(`?${key}`, asked.length ? list(`${key}.showIf`, showIf) : []);
    reads.set(`=${key}`, [...asked, ...(way === "formula" ? list(`${key}.formula`, source) : [])]);
  }
  const done = new Set<string>();
  const follow = (step: string, path: string[]) => {
    if (done.has(step)) return;
    for (const next of reads.get(step) ?? []) {
      const seen = path.indexOf(next.step);
      if (seen < 0) {
        follow(next.step, [...path, next.step]);
        continue;
      }
      const circle = quotes.round([...path.slice(seen), next.step]);
      problems.push({ where: next.where, text: "This goes round in circles: {path}.", values: { path: circle }, at: next.at, to: next.to });
    }
    done.add(step);
  };
  for (const step of reads.keys()) follow(step, [step]);
  return problems;
}

/** The formula with one name replaced by another. Texts and functions stay. */
export function rename(source: string, from: string, to: string): string {
  let tokens: Token[];
  try {
    ({ tokens } = quotes.parsed(source));
  } catch {
    // A formula with a mistake in it still gets the new name wherever the old one stands alone.
    return source.replace(/[\p{L}_][\p{L}\p{M}\p{N}_]*/gu, (word) => (word.toLowerCase() === from ? to : word));
  }
  let text = source;
  for (const [index, token] of [...tokens.entries()].reverse()) {
    if (token.kind === "name" && token.text === from && tokens[index + 1]?.text !== "(") text = text.slice(0, token.at) + to + text.slice(token.to);
  }
  return text;
}
/** Gives a question another name, in every formula too. */
export function renameEverywhere<T>(config: Config<T>, from: string, to: string): Config<T> {
  const swap = (answers: Config["trials"][number]["answers"]) => Object.fromEntries(Object.entries(answers).map(([key, answer]) => [key === from ? to : key, answer]));
  return {
    ...config,
    questions: config.questions.map((question) => ({ ...question, key: question.key === from ? to : question.key, showIf: rename(question.showIf, from, to), formula: rename(question.formula, from, to) })),
    own: config.own.map((line) => ({ ...line, formula: rename(line.formula, from, to) })),
    trials: config.trials.map((trial) => ({ ...trial, answers: swap(trial.answers) })),
  };
}

/** Gives an option another key: in the answers that chose it and in formulas that compare with it. */
export function renameOption<T>(config: Config<T>, question: string, from: string, to: string): Config<T> {
  if (from === to) return config;
  const swap = (source: string): string => {
    const places: { at: number; to: number }[] = [];
    const visit = (node: Node) => {
      if (node.type === "pair") {
        for (const [one, other] of [
          [node.left, node.right],
          [node.right, node.left],
        ])
          if (one.type === "name" && one.name === question && other.type === "text" && other.text.toLowerCase() === from) places.push(other);
        visit(node.left);
        visit(node.right);
      } else if (node.type === "call") node.args.forEach(visit);
      else if ("inner" in node) visit(node.inner);
    };
    try {
      visit(quotes.parsed(source).node);
    } catch {
      return source;
    }
    return places.sort((a, b) => b.at - a.at).reduce((text, place) => `${text.slice(0, place.at)}"${to}"${text.slice(place.to)}`, source);
  };
  return {
    ...config,
    questions: config.questions.map((one) => ({
      ...one,
      ...(one.key === question ? { options: one.options.map((option) => (option.key === from ? { ...option, key: to } : option)), start: one.start === from ? to : one.start } : {}),
      showIf: swap(one.showIf),
      formula: swap(one.formula),
    })),
    own: config.own.map((line) => ({ ...line, formula: swap(line.formula) })),
    trials: config.trials.map((trial) => ({ ...trial, answers: trial.answers[question] === from ? { ...trial.answers, [question]: to } : trial.answers })),
  };
}

/** One row of a condition: this answer, compared like this, with that. */
export type Row = { key: string; sign: "=" | "!=" | ">" | ">=" | "<" | "<=" | "on" | "off" | "weekend" | "workday"; value: string };
export type Rows = { join: "and" | "or"; rows: Row[] };

/** Reads a condition as rows, when it is simple enough to be shown that way. */
export function rowsOf(source: string, config: Config): Rows | undefined {
  let node: Node;
  try {
    ({ node } = quotes.parsed(source));
  } catch {
    return undefined;
  }
  const questionOf = (part: Node) => (part.type === "name" ? config.questions.find((one) => one.key === part.name) : undefined);
  const one = (part: Node, off = false): Row | undefined => {
    if (part.type === "group") return one(part.inner, off);
    if (part.type === "not" && !off) return one(part.inner, true);
    if (part.type === "name") return questionOf(part)?.kind === "switch" ? { key: part.name, sign: off ? "off" : "on", value: "" } : undefined;
    if (part.type === "call" && part.name === "weekend" && questionOf(part.args[0])?.kind === "date") return { key: (part.args[0] as { name: string }).name, sign: off ? "workday" : "weekend", value: "" };
    if (off || part.type !== "pair" || part.left.type !== "name") return undefined;
    const question = questionOf(part.left);
    if (!question || !["=", "!=", ">", ">=", "<", "<="].includes(part.sign)) return undefined;
    const sign = part.sign as Row["sign"];
    if (part.right.type === "number" && isNumber(question.kind)) return { key: question.key, sign, value: math.plain(part.right.num) };
    const { right } = part;
    if (right.type !== "text" || !isChoice(question.kind)) return undefined;
    const option = question.options.find((item) => [item.key, item.name].some((word) => word.toLowerCase() === right.text.toLowerCase()));
    return option ? { key: question.key, sign, value: option.key } : undefined;
  };
  const spread = (part: Node, sign: string): Node[] => (part.type === "pair" && part.sign === sign ? [...spread(part.left, sign), ...spread(part.right, sign)] : [part]);
  const join = node.type === "pair" && node.sign === "or" ? "or" : "and";
  const rows = spread(node, join).map((part) => one(part));
  return rows.every((row) => row !== undefined) ? { join, rows } : undefined;
}
export function writeRows({ join, rows }: Rows, config: Config): string {
  return rows
    .map(({ key, sign, value }) => {
      if (sign === "on") return key;
      if (sign === "off") return `not ${key}`;
      if (sign === "weekend") return `weekend(${key})`;
      if (sign === "workday") return `not weekend(${key})`;
      const question = config.questions.find((one) => one.key === key);
      return `${key} ${sign} ${question && isChoice(question.kind) ? `"${value}"` : value || "0"}`;
    })
    .join(` ${join} `);
}

/** A part of a formula with its value, drawn as a bracket under the words it covers. */
export type Span = { from: number; to: number; level: number; value?: Value; node: Node };

/** Lays a formula open: the brackets, from the inside out, and what each one comes to. */
export function layOpen(parsed: Parsed, values: ReadonlyMap<Node, Value>): Span[] {
  const spans: Span[] = [];
  const at = (place: number) => parsed.tokens.findIndex((token) => token.at === place);
  const until = (place: number) => parsed.tokens.findIndex((token) => token.to === place && token.kind !== "end");
  const visit = (node: Node, outer: Node = node): number => {
    if (node.type === "group") return visit(node.inner, outer);
    // 20% and -50 read as one word.
    if (node.type === "percent" || (node.type === "minus" && node.inner.type === "number")) return visit(node.inner);
    const parts = node.type === "pair" ? [node.left, node.right] : node.type === "call" ? (node.name === "price" ? [] : node.args) : "inner" in node ? [node.inner] : [];
    const inside = parts.map((part) => visit(part));
    if (node.type === "number" || node.type === "text") return 0;
    const level = node.type === "name" ? 0 : Math.max(0, ...inside) + 1;
    spans.push({ from: at(outer.at), to: until(outer.to), level, value: values.get(node), node });
    return level;
  };
  visit(parsed.node);
  return spans;
}
