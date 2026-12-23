// Project files: reading them carefully, opening those of the first version,
// and keeping the texts of a template translatable until somebody edits them.
import { t } from "../i18n";
import { type Answers, type Config, isChoice, isNumber, type Kind, kinds, type Own, type Question, type Style, styles, type Trial, ways } from "./config";
import { quotes } from "./kit";
import { currencies, localeFor, locales } from "./money";
import { isName, nameFor } from "./names";

export const limits = { questions: 40, options: 24, tiers: 12, own: 20, trials: 24, text: 5000, picture: 400_000, file: 8_000_000, amount: 1_000_000_000 };

/** A text of a template carries its key until it is edited. Then it is just a text. */
export type DraftText = string | { key: string };
export type Draft = Config<DraftText>;

type Fields = Record<string, unknown>;
const fieldsOf = (value: unknown): Fields | undefined => (value && typeof value === "object" && !Array.isArray(value) ? (value as Fields) : undefined);
const isPicture = (text: unknown): text is string => typeof text === "string" && text.length <= limits.picture && /^data:image\/(png|jpeg|webp|gif|svg\+xml)[;,]/.test(text);
export const isMail = (text: string) => /^[^\s@,;?&]+@[^\s@,;?&]+\.[^\s@,;?&]+$/.test(text);
export const isAddress = (text: string) => /^https:\/\/[^\s/]+\.[^\s]+$/.test(text) && URL.canParse(text);

function mapQuestion<A, B>(question: Question<A>, map: (text: A) => B): Question<B> {
  return { ...question, name: map(question.name), help: map(question.help), unit: map(question.unit), options: question.options.map((option) => ({ ...option, name: map(option.name) })) };
}
export function mapTexts<A, B>(config: Config<A>, map: (text: A) => B): Config<B> {
  return {
    ...config,
    title: map(config.title),
    intro: map(config.intro),
    footer: map(config.footer),
    questions: config.questions.map((question) => mapQuestion(question, map)),
    own: config.own.map((line) => ({ ...line, name: map(line.name) })),
    trials: config.trials.map((trial) => ({ ...trial, name: map(trial.name) })),
  };
}
/** With the soft hyphens of the dictionary, which say where a long word may part on a narrow key. */
export const readParted = (text: DraftText): string => (typeof text === "string" ? text : t(text.key));
/** Everywhere else a text is plain: it can be copied, typed over and saved. */
export const readText = (text: DraftText): string => (typeof text === "string" ? text : readParted(text).replaceAll("\u00ad", ""));
/** The draft as visitors get it: texts in the language of the page, numbers the way they are written there. */
export const settleTexts = (draft: Draft, language: string): Config => ({ ...mapTexts(draft, readText), locale: draft.locale ?? localeFor(language, draft.currency) });

/** Turns a project of the first version into one of today. */
function upgrade(old: Fields): Fields {
  const taken: string[] = [];
  const questions = (Array.isArray(old.items) ? old.items : []).map((entry): Fields => {
    const item = fieldsOf(entry) ?? {};
    const key = nameFor(String(item.name ?? ""), taken);
    taken.push(key);
    const names: string[] = [];
    const options = (Array.isArray(item.choices) ? item.choices : []).map((choice): Fields => {
      const { name, price } = fieldsOf(choice) ?? {};
      names.push(nameFor(String(name ?? ""), names));
      return { key: names[names.length - 1], name, price };
    });
    const kind = { slider: "slider", toggle: "switch", select: "list" }[String(item.kind)];
    return {
      key,
      kind,
      name: item.name,
      min: item.min,
      max: item.max,
      start: kind === "switch" ? item.amount === 1 : kind === "list" ? names[Number(item.amount)] : item.amount,
      way: "each",
      rate: item.rate,
      options: kind === "list" ? options : [],
    };
  });
  const { title, intro, footer, currency, locale, color, fee, discount, threshold, tax, deposit } = old;
  return { version: 2, title, intro, footer, currency, locale, style: "classic", accent: color, questions, fee, discount, threshold, tax, deposit };
}

/** Reads something unknown and returns a clean project, or says in words what is wrong with it. */
function read<Text>(input: unknown, textOf: (value: unknown, label: string, needed?: boolean) => Text): Config<Text> {
  const given = fieldsOf(input);
  if (!given || !(Array.isArray(given.questions) || Array.isArray(given.items))) throw new Error(t("This file holds no calculator. Open a .json file that CalcCanvas saved."));
  if (typeof given.version === "number" && given.version > 2) throw new Error(t("This project comes from a newer CalcCanvas. Reload the page and open it again."));
  const from = Array.isArray(given.questions) ? given : upgrade(given);

  const amount = (value: unknown, label: string, low = -limits.amount, high = limits.amount, otherwise = 0): number => {
    if (value === undefined || value === null) return otherwise;
    if (typeof value !== "number" || !Number.isFinite(value) || value < low || value > high) throw new Error(t("“{label}” needs a number from {low} to {high}.", { label, low: low.toLocaleString("en-GB"), high: high.toLocaleString("en-GB") }));
    return value;
  };
  const list = (value: unknown, label: string, most: number): Fields[] => {
    if (value === undefined) return [];
    if (!Array.isArray(value) || value.length > most) throw new Error(t("“{label}” can hold up to {count} entries.", { label, count: most }));
    return value.map((entry) => fieldsOf(entry) ?? {});
  };
  const word = (value: unknown, label: string): string => {
    if (value === undefined || value === null) return "";
    if (typeof value !== "string" || value.length > limits.text) throw new Error(t("“{label}” has to be a text of up to {count} characters.", { label, count: limits.text }));
    return value;
  };
  const oneOf = <T extends string>(value: unknown, all: readonly T[], otherwise: T): T => (all.includes(value as T) ? (value as T) : otherwise);

  const names: string[] = [];
  const questions = list(from.questions, t("Questions"), limits.questions).map((entry, index): Question<Text> => {
    const where = t("Question {number}", { number: index + 1 });
    const label = typeof entry.name === "string" && entry.name.trim() ? entry.name : where;
    if (!kinds.includes(entry.kind as Kind)) throw new Error(t("“{label}” is a kind of question that this version does not know.", { label }));
    const kind = entry.kind as Kind;
    const name = textOf(entry.name, where, true);
    const key = typeof entry.key === "string" && isName(entry.key) && !names.includes(entry.key) ? entry.key : nameFor(typeof entry.key === "string" ? entry.key : label, names);
    names.push(key);
    const min = amount(entry.min, label, -1_000_000, 1_000_000);
    const max = amount(entry.max, label, -1_000_000, 1_000_000, Math.max(min + 1, 10));
    const step = amount(entry.step, label, 0.001, 1_000_000, 1);
    if (isNumber(kind) && min >= max) throw new Error(t("“{label}” needs a smallest value below its largest one.", { label }));
    const taken: string[] = [];
    const options = list(entry.options, label, limits.options).map((option) => {
      const text = textOf(option.name, label, true);
      const id = typeof option.key === "string" && option.key && !taken.includes(option.key) ? option.key.slice(0, 60) : nameFor(typeof option.name === "string" ? option.name : "", taken);
      taken.push(id);
      return { key: id, name: text, price: amount(option.price, label), ...(isPicture(option.picture) ? { picture: option.picture } : {}) };
    });
    if (isChoice(kind) && !options.length) throw new Error(t("“{label}” needs at least one option.", { label }));
    const question: Question<Text> = {
      key,
      kind,
      name,
      help: textOf(entry.help, label),
      min,
      max,
      step,
      unit: textOf(entry.unit, label),
      start: "",
      way: oneOf(entry.way, ways, "each"),
      rate: amount(entry.rate, label),
      tiers: list(entry.tiers, label, limits.tiers).map((tier) => ({ from: amount(tier.from, label, 0), rate: amount(tier.rate, label) })),
      above: entry.above === true,
      formula: word(entry.formula, label),
      options,
      showIf: word(entry.showIf, label),
    };
    return { ...question, start: quotes.settle(question as unknown as Question, entry.start) };
  });
  if (!questions.length) throw new Error(t("This calculator has no questions. Add at least one."));

  const answersOf = (value: unknown): Answers => {
    const answers = fieldsOf(value) ?? {};
    return Object.fromEntries(questions.map((question) => [question.key, quotes.settle(question as unknown as Question, answers[question.key] ?? question.start)]));
  };
  const { currency } = from;
  if (typeof currency !== "string" || !(currencies as readonly string[]).includes(currency)) throw new Error(t("The currency “{code}” is not one that CalcCanvas knows.", { code: String(currency ?? "") }));
  if (from.locale !== undefined && !locales.includes(String(from.locale))) throw new Error(t("The number format “{code}” is not one that CalcCanvas knows.", { code: String(from.locale) }));
  if (from.accent !== undefined && from.accent !== "page" && !/^#[\da-f]{6}$/i.test(String(from.accent))) throw new Error(t("The colour of the calculator has to look like #2A2350."));
  const request = fieldsOf(from.request) ?? {};
  const mail = word(request.mail, t("Mail address")).trim();
  const address = word(request.address, t("Form address")).trim();
  return {
    version: 2,
    title: textOf(from.title, t("Title"), true),
    intro: textOf(from.intro, t("Introduction")),
    footer: textOf(from.footer, t("Fine print")),
    currency,
    ...(typeof from.locale === "string" ? { locale: from.locale } : {}),
    style: oneOf<Style>(from.style, styles, "classic"),
    accent: typeof from.accent === "string" ? from.accent : "page",
    questions,
    fee: amount(from.fee, t("Base fee"), 0),
    own: list(from.own, t("Your own lines"), limits.own).map((entry): Own<Text> => {
      const label = typeof entry.name === "string" && entry.name.trim() ? entry.name : t("Your own lines");
      const key = typeof entry.key === "string" && isName(entry.key) && !names.includes(entry.key) ? entry.key : nameFor(label, names);
      names.push(key);
      return { key, name: textOf(entry.name, label, true), rate: amount(entry.rate, label), formula: word(entry.formula, label) };
    }),
    minimum: amount(from.minimum, t("Minimum order"), 0),
    discount: amount(from.discount, t("Discount (%)"), 0, 100),
    threshold: amount(from.threshold, t("Discount threshold"), 0),
    tax: amount(from.tax, t("Tax (%)"), 0, 100),
    taxed: from.taxed === true,
    deposit: amount(from.deposit, t("Deposit (%)"), 0, 100),
    compare: from.compare === true,
    request: {
      way: oneOf(request.way, ["off", "mail", "form"] as const, "off"),
      mail: isMail(mail) ? mail : "",
      address: isAddress(address) ? address : "",
      phone: request.phone === true,
      note: request.note === true,
    },
    trials: list(from.trials, t("Kept orders"), limits.trials).map((entry): Trial<Text> => {
      const expected = typeof entry.expected === "string" && /^-?\d{1,15}(\.\d{1,6})?$/.test(entry.expected) ? entry.expected : undefined;
      const day = Number.isInteger(entry.day) && Math.abs(Number(entry.day)) < 100_000 ? Number(entry.day) : undefined;
      return { name: textOf(entry.name, t("Kept orders"), true), answers: answersOf(entry.answers), ...(expected ? { expected } : {}), ...(day === undefined ? {} : { day }) };
    }),
  };
}

/** Checks a project file. Everything in it is plain text. */
export const check = (input: unknown): Config =>
  read(input, (value, label, needed) => {
    if (value === undefined && !needed) return "";
    if (typeof value !== "string" || value.length > limits.text) throw new Error(t("“{label}” has to be a text of up to {count} characters.", { label, count: limits.text }));
    if (needed && !value.trim()) throw new Error(t("“{label}” has no text. Give it one.", { label }));
    return value;
  });
/** Checks a draft from this device, whose texts may still belong to a template. */
export const checkDraft = (input: unknown): Draft =>
  read<DraftText>(input, (value) => {
    const key = fieldsOf(value)?.key;
    return typeof key === "string" ? { key } : typeof value === "string" ? value.slice(0, limits.text) : "";
  });

/** Opens the text of a project file. */
export function openProject(text: string): Config {
  let data: unknown;
  try {
    data = JSON.parse(text.replace(/^\uFEFF/, ""));
  } catch {
    throw new Error(t("This file is damaged or is not a project. Open a .json file that CalcCanvas saved."));
  }
  return check(data);
}
export const writeProject = (config: Config): string => `${JSON.stringify(config, null, 2)}\n`;
