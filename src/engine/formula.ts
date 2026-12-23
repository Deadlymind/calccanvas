// The language for rules: 35 * roundup(children / 12). It is read by a small
// parser of its own and worked out step by step. Nothing is ever handed to the
// browser as code.
//
// The exported calculator carries the source of this function, so nothing in
// it may refer to anything outside of it. See src/widget/export.ts.
import type { MathKit, Num } from "./number";

/** What a part of a formula can be. `null` is "not answered", such as a date nobody picked. */
export type Value = Num | boolean | null | { readonly day: number } | { readonly words: readonly string[] };
export type Token = { kind: "number" | "text" | "name" | "sign" | "end"; text: string; at: number; to: number };
type Place = { at: number; to: number };
export type Node = Place &
  (
    | { type: "number"; num: Num }
    | { type: "text"; text: string }
    | { type: "name"; name: string }
    | { type: "call"; name: string; args: Node[] }
    | { type: "pair"; sign: string; left: Node; right: Node }
    | { type: "minus" | "not" | "percent" | "group"; inner: Node }
  );
export type Parsed = { source: string; tokens: Token[]; node: Node };
/** Where names get their meaning. `undefined` means there is no such name. */
export type Scope = {
  value: (name: string, place: Place) => Value | undefined;
  price: (name: string, place: Place) => Num | undefined;
  today: number;
};
/** A mistake in a formula: a sentence with gaps, what goes into them, and where it is. */
export type Slip = Error & Place & { values: Record<string, string> };

export function createFormula(math: MathKit) {
  const slip = (text: string, { at, to }: Place, values: Record<string, string> = {}): Slip => Object.assign(new Error(text), { at, to, values });

  /** How each function is used, which is also what a wrong call is answered with. */
  const functions: Record<string, { least: number; most: number; example: string }> = {
    if: { least: 3, most: 3, example: "if(hours > 8, 50, 0)" },
    min: { least: 1, most: 20, example: "min(hours, 8)" },
    max: { least: 1, most: 20, example: "max(0, guests - 10)" },
    round: { least: 1, most: 2, example: "round(hours * 12.5, 5)" },
    roundup: { least: 1, most: 2, example: "roundup(guests / 12)" },
    rounddown: { least: 1, most: 2, example: "rounddown(guests / 12)" },
    price: { least: 1, most: 1, example: "price(hours)" },
    weekend: { least: 1, most: 1, example: "weekend(date)" },
    weekday: { least: 1, most: 1, example: "weekday(date)" },
    month: { least: 1, most: 1, example: "month(date)" },
    daysuntil: { least: 1, most: 1, example: "daysuntil(date)" },
  };
  const otherNames: Record<string, string> = { ceil: "roundup", ceiling: "roundup", floor: "rounddown" };
  const signs: Record<string, string> = { "×": "*", "·": "*", "÷": "/", "−": "-", "–": "-", "≤": "<=", "≥": ">=", "≠": "!=", "<>": "!=", "==": "=", "&&": "and", "||": "or" };
  const quotes: Record<string, string> = { '"': '"', "'": "'", "“": "”", "„": "“”", "«": "»", "‘": "’" };

  /** The one way to write numbers, for everything that looks like another one. */
  const plainly = (place: Place) => slip("Write numbers with a point and without separators, like 1250.50.", place);
  /** Whether this comma stands between two digits without a space, like the one in 12,5. */
  const tight = (tokens: readonly Token[], at: number): boolean => {
    const [before, comma, after] = [tokens[at - 1], tokens[at], tokens[at + 1]];
    return comma?.kind === "sign" && comma.text === "," && before?.kind === "number" && after?.kind === "number" && before.to === comma.at && comma.to === after.at;
  };

  const read = (source: string): Token[] => {
    let tokens: Token[] = [];
    const shape = /\s+|(\d+(?:\.\d+)?|\.\d+)|([\p{L}_][\p{L}\p{M}\p{N}_]*)|(<=|>=|<>|!=|==|&&|\|\||[-+*/%()=<>,;×·÷−–≤≥≠])/uy;
    let at = 0;
    while (at < source.length) {
      // 1'250 is a number to some people, and never the beginning of a text.
      const last = tokens[tokens.length - 1];
      if (/['’]/.test(source[at]) && last?.kind === "number" && last.to === at && /^\d{3}(?!\d)/.test(source.slice(at + 1))) throw plainly({ at: last.at, to: at + 4 });
      const closing = quotes[source[at]];
      if (closing) {
        let end = at + 1;
        while (end < source.length && !closing.includes(source[end])) end += 1;
        if (end >= source.length) throw slip("The text that starts here needs a closing quotation mark.", { at, to: source.length });
        tokens.push({ kind: "text", text: source.slice(at + 1, end), at, to: end + 1 });
        at = end + 1;
        continue;
      }
      shape.lastIndex = at;
      const found = shape.exec(source);
      if (!found) throw slip("“{sign}” has no meaning in a formula.", { at, to: at + 1 }, { sign: source[at] });
      const [text, number, name, sign] = found;
      const to = at + text.length;
      if (number) tokens.push({ kind: "number", text, at, to });
      else if (name) tokens.push({ kind: /^(and|or|not)$/i.test(name) ? "sign" : "name", text: name.toLowerCase(), at, to });
      else if (sign) tokens.push({ kind: "sign", text: signs[sign] ?? sign, at, to });
      at = to;
    }
    tokens.push({ kind: "end", text: "", at: source.length, to: source.length });
    // Where semicolons stand between the values, a comma between two digits is a decimal one: min(hours * 1,5; 8).
    if (tokens.some((token) => token.kind === "sign" && token.text === ";"))
      tokens = tokens.reduce<Token[]>((all, token, index) => {
        if (index > 1 && tight(tokens, index - 1) && all.length > 1 && all[all.length - 1].text === "," && !all[all.length - 2].text.includes(".") && !token.text.includes(".")) {
          const whole = all[all.length - 2];
          return [...all.slice(0, -2), { kind: "number", text: `${whole.text}.${token.text}`, at: whole.at, to: token.to }];
        }
        return [...all, token];
      }, []);
    return tokens;
  };

  const parse = (source: string): Parsed => {
    const tokens = read(source);
    // Whatever reads a formula or works it out goes as deep as its brackets do, and that has to end somewhere.
    if (tokens.length > 500) throw slip("This formula is too long. Split it up, for example into several lines of your own.", { at: tokens[500].at, to: source.length });
    let index = 0;
    const here = () => tokens[index];
    const is = (...wanted: string[]) => here().kind === "sign" && wanted.includes(here().text);
    const step = () => {
      index += 1;
      return tokens[index - 1];
    };
    const shown = (token: Token) => source.slice(token.at, token.to);
    /** Two numbers in a row are one that somebody wrote in another way, such as 1 250. */
    const split = () => index > 0 && tokens[index - 1].kind === "number" && here().kind === "number";

    // From the loosest sign to the tightest one.
    const chain = (inner: () => Node, ...wanted: string[]): Node => {
      let left = inner();
      while (is(...wanted)) {
        const sign = step().text;
        const right = inner();
        left = { type: "pair", sign, left, right, at: left.at, to: right.to };
      }
      return left;
    };
    const either = (): Node => chain(both, "or");
    const both = (): Node => chain(negated, "and");
    const negated = (): Node => {
      if (!is("not")) return compared();
      const { at } = step();
      const inner = negated();
      return { type: "not", inner, at, to: inner.to };
    };
    const compared = (): Node => {
      const left = sum();
      const comparisons = ["=", "!=", "<", "<=", ">", ">="];
      if (!is(...comparisons)) return left;
      const sign = step().text;
      const right = sum();
      if (is(...comparisons)) throw slip("Compare two things at a time and join them with “and”, like hours > 2 and hours < 8.", here());
      return { type: "pair", sign, left, right, at: left.at, to: right.to };
    };
    const sum = (): Node => chain(product, "+", "-");
    const product = (): Node => chain(signed, "*", "/");
    const signed = (): Node => {
      if (is("+")) {
        step();
        return signed();
      }
      if (!is("-")) return percent();
      const { at } = step();
      const inner = signed();
      return { type: "minus", inner, at, to: inner.to };
    };
    const percent = (): Node => {
      let node = single();
      while (is("%")) node = { type: "percent", inner: node, at: node.at, to: step().to };
      return node;
    };
    const close = (opened: Token): number => {
      if (is(")")) return step().to;
      if (here().kind === "end") throw slip("This bracket is opened but never closed.", opened);
      if (is(",", ";")) throw slip("“{sign}” only belongs between the values of a function.", here(), { sign: shown(here()) });
      if (split()) throw plainly({ at: tokens[index - 1].at, to: here().to });
      throw slip("Something is missing before “{sign}”, such as + or *.", here(), { sign: shown(here()) });
    };
    const single = (): Node => {
      const token = step();
      const { at, to } = token;
      if (token.kind === "number") return { type: "number", num: math.from(token.text), at, to };
      if (token.kind === "text") return { type: "text", text: token.text, at, to };
      if (token.kind === "name") {
        if (!is("(")) return { type: "name", name: token.text, at, to };
        const opened = step();
        const name = otherNames[token.text] ?? token.text;
        const use = Object.hasOwn(functions, name) ? functions[name] : undefined;
        if (!use) throw slip("There is no function called “{name}”. You can use: {list}.", token, { name: shown(token), list: Object.keys(functions).join(", ") });
        const from = index;
        const args: Node[] = [];
        if (!is(")")) {
          args.push(either());
          while (is(",", ";")) {
            step();
            args.push(either());
          }
        }
        const end = close(opened);
        if (args.length < use.least || args.length > use.most) {
          // A decimal comma makes two values out of one.
          const comma = tokens.findIndex((_, place) => place > from && place < index && tight(tokens, place));
          if (comma > 0) throw plainly({ at: tokens[comma - 1].at, to: tokens[comma + 1].to });
          throw slip("“{name}” works like this: {example}.", { at, to: end }, { name, example: use.example });
        }
        return { type: "call", name, args, at, to: end };
      }
      if (token.kind === "sign" && token.text === "(") {
        const inner = either();
        return { type: "group", inner, at, to: close(token) };
      }
      if (token.kind === "end") throw source.trim() ? slip("The formula stops too early. Something is missing at the end.", { at: Math.max(0, source.trimEnd().length - 1), to: source.length }) : slip("The formula is empty.", token);
      throw slip("“{sign}” does not belong here.", token, { sign: shown(token) });
    };

    const node = either();
    const rest = here();
    if (rest.kind === "end") return { source, tokens, node };
    const before = tokens[index - 1];
    const after = tokens[index + 1];
    if (is(",") && before.kind === "number" && after.kind === "number") throw plainly({ at: before.at, to: after.to });
    if (split()) throw plainly({ at: before.at, to: rest.to });
    if (is(",", ";")) throw slip("“{sign}” only belongs between the values of a function.", rest, { sign: shown(rest) });
    if (is(")")) throw slip("There is one closing bracket too many.", rest);
    throw slip("Something is missing between “{left}” and “{right}”, such as + or *.", { at: before.at, to: rest.to }, { left: shown(before), right: shown(rest) });
  };

  const isNumber = (value: Value): value is Num => value !== null && typeof value === "object" && "n" in value;
  /** Yes or no: an amount counts as yes unless it is zero. */
  const holds = (value: Value): boolean => (typeof value === "boolean" ? value : value !== null && (!isNumber(value) || value.n !== 0n));
  /** The number of a day, for dates that exist: 30 February does not. The year 0002 is one that is still being typed. */
  const dayOf = (text: string): number | undefined => {
    const time = /^[1-9]\d{3}-\d{2}-\d{2}$/.test(text) ? Date.parse(text) : Number.NaN;
    return Number.isNaN(time) || new Date(time).toISOString().slice(0, 10) !== text ? undefined : time / 86_400_000;
  };

  /** Works a formula out. `note` hears the value of every part that was needed. */
  const evaluate = (node: Node, scope: Scope, note?: (node: Node, value: Value) => void): Value => {
    const go = (part: Node): Value => {
      const value = work(part);
      note?.(part, value);
      return value;
    };
    /** As an amount. Yes counts as 1, no and "not answered" as 0. */
    const amount = (part: Node): Num => {
      const value = go(part);
      if (isNumber(value)) return value;
      if (value === null || typeof value === "boolean") return value ? math.make(1n) : math.zero;
      throw slip("day" in value ? "This is a date, not a number." : "This is a choice, not a number.", part);
    };
    const compare = (sign: string, left: Node, right: Node): boolean => {
      const [a, b] = [go(left), go(right)];
      if (a === null || b === null) return false;
      const text = (value: Value) => (value !== null && typeof value === "object" && "words" in value ? value.words : undefined);
      const day = (value: Value) => (value !== null && typeof value === "object" && "day" in value ? value.day : dayOf(text(value)?.[0] ?? ""));
      const [first, second] = [text(a), text(b)];
      let order: number | undefined;
      if (first && second) {
        const plain = (word: string) => word.trim().toLowerCase();
        const same = first.some((word) => second.some((other) => plain(word) === plain(other)));
        order = same ? 0 : undefined;
        if (sign !== "=" && sign !== "!=") throw slip("A choice can only be compared with = or !=.", { at: left.at, to: right.to });
      } else if (first || second || (typeof a === "object" && "day" in a) || (typeof b === "object" && "day" in b)) {
        const [from, to] = [day(a), day(b)];
        if (from === undefined || to === undefined) throw slip("These two cannot be compared.", { at: left.at, to: right.to });
        order = from - to;
      } else {
        const num = (value: Value) => (isNumber(value) ? value : value ? math.make(1n) : math.zero);
        order = math.compare(num(a), num(b));
      }
      if (order === undefined) return sign === "!=";
      return { "=": order === 0, "!=": order !== 0, "<": order < 0, "<=": order <= 0, ">": order > 0, ">=": order >= 0 }[sign] ?? false;
    };
    const call = (part: Node & { type: "call" }): Value => {
      const { name, args } = part;
      if (name === "if") return go(holds(go(args[0])) ? args[1] : args[2]);
      if (name === "price") {
        const [target] = args;
        const price = target.type === "name" ? scope.price(target.name, target) : undefined;
        if (!price) throw slip("“{name}” works like this: {example}.", part, { name, example: functions.price.example });
        return price;
      }
      if (name === "min" || name === "max") return args.map(amount).reduce((best, one) => (math.compare(one, best) < 0 === (name === "min") ? one : best));
      if (name.startsWith("round")) {
        const size = args[1] ? amount(args[1]) : math.make(1n);
        if (size.n <= 0n) throw slip("The step to round to has to be above zero.", args[1] ?? part);
        return math.step(amount(args[0]), size, name === "roundup" ? "up" : name === "rounddown" ? "down" : "near");
      }
      const date = go(args[0]);
      const day = date === null ? undefined : typeof date === "object" && "day" in date ? date.day : typeof date === "object" && "words" in date ? dayOf(date.words[0]) : undefined;
      if (date === null) return null;
      if (day === undefined) throw slip("“{name}” needs a date, for example the answer to a date question.", part, { name });
      // Day 0 was a Thursday.
      const weekday = ((((day + 3) % 7) + 7) % 7) + 1;
      if (name === "weekend") return weekday > 5;
      const count = name === "weekday" ? weekday : name === "month" ? new Date(day * 86_400_000).getUTCMonth() + 1 : day - scope.today;
      return math.make(BigInt(count));
    };
    const work = (part: Node): Value => {
      switch (part.type) {
        case "number":
          return part.num;
        case "text":
          return { words: [part.text] };
        case "name": {
          const value = scope.value(part.name, part);
          if (value !== undefined) return value;
          if (part.name === "true" || part.name === "false") return part.name === "true";
          throw slip("There is no answer called “{name}”.", part, { name: part.name });
        }
        case "group":
          return go(part.inner);
        case "minus":
          return math.less(math.zero, amount(part.inner));
        case "percent":
          return math.over(amount(part.inner), math.make(100n));
        case "not":
          return !holds(go(part.inner));
        case "call":
          return call(part);
        case "pair": {
          const { sign, left, right } = part;
          if (sign === "and") return holds(go(left)) && holds(go(right));
          if (sign === "or") return holds(go(left)) || holds(go(right));
          if (!"+-*/".includes(sign)) return compare(sign, left, right);
          const [a, b] = [amount(left), amount(right)];
          if (sign === "+") return math.add(a, b);
          if (sign === "-") return math.less(a, b);
          if (sign === "*") return math.times(a, b);
          if (b.n === 0n) throw slip("This divides by zero.", { at: left.at, to: right.to });
          return math.over(a, b);
        }
      }
    };
    return go(node);
  };

  return { parse, evaluate, holds, isNumber, dayOf, functions, slip, tight };
}
export type FormulaKit = ReturnType<typeof createFormula>;
