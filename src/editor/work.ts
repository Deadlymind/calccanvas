// Everything that can be done to a calculator. Each change returns a new
// project, so that each one can be undone.
import { type Answers, isChoice, isNumber, type Kind, type Own, type Question } from "../engine/config";
import { renameEverywhere, renameOption } from "../engine/examine";
import { quotes } from "../engine/kit";
import { nameFor } from "../engine/names";
import { type Draft, type DraftText, readText } from "../engine/project";
import { newQuestion } from "../engine/templates";

/** A project, and a lasting mark for each of its questions, whatever they are called. */
export type Work = { draft: Draft; ids: readonly string[] };
export type Ask = Question<DraftText>;

let made = 0;
export const newMark = (): string => {
  made += 1;
  return `q${made}`;
};
export const opened = (draft: Draft): Work => ({ draft, ids: draft.questions.map(newMark) });

export const questionOf = (work: Work, id: string | null): Ask | undefined => (id === null ? undefined : work.draft.questions[work.ids.indexOf(id)]);
/** Names that formulas already use. */
export const namesOf = (draft: Draft): string[] => [...draft.questions.map((question) => question.key), ...draft.own.map((line) => line.key)];
/** The nearest answer a question allows. Which texts it shows makes no difference. */
const settled = (question: Ask): Ask => ({ ...question, start: quotes.settle(question as unknown as Question, question.start) });

export const setDraft = (work: Work, part: Partial<Draft>): Work => ({ ...work, draft: { ...work.draft, ...part } });

export function changeQuestion(work: Work, id: string, part: Partial<Ask>): Work {
  const index = work.ids.indexOf(id);
  return setDraft(work, { questions: work.draft.questions.map((question, at) => (at === index ? settled({ ...question, ...part }) : question)) });
}

/** Another name in formulas, in every formula that uses it. */
export function rekey(work: Work, id: string, key: string): Work {
  const question = questionOf(work, id);
  return !question || question.key === key ? work : { ...work, draft: renameEverywhere(work.draft, question.key, key) };
}
/** Another title. The name in formulas goes with it, unless somebody chose that name. */
export function retitle(work: Work, id: string, title: string): Work {
  const question = questionOf(work, id);
  if (!question) return work;
  const others = namesOf(work.draft).filter((name) => name !== question.key);
  const before = readText(question.name);
  const follows = !before.trim() || question.key === nameFor(before, others);
  const next = changeQuestion(work, id, { name: title });
  return follows && title.trim() ? rekey(next, id, nameFor(title, others)) : next;
}

/** Another kind of question. What still makes sense for it stays. */
export function changeKind(work: Work, id: string, kind: Kind): Work {
  const question = questionOf(work, id);
  if (!question || question.kind === kind) return work;
  const fresh = newQuestion(kind, []);
  const options = !isChoice(kind) ? [] : question.options.length ? question.options : fresh.options;
  const { min, max, step, unit } = isNumber(question.kind) || !isNumber(kind) ? question : fresh;
  const way = kind === "date" ? (question.way === "formula" ? "formula" : "none") : question.way === "volume" && !isNumber(kind) ? "each" : question.way;
  const start = isChoice(kind) && !isChoice(question.kind) ? options[0].key : question.start;
  return changeQuestion(work, id, { kind, options, min, max, step, unit, way, start });
}

const insert = <T>(list: readonly T[], at: number, item: T): T[] => [...list.slice(0, at), item, ...list.slice(at)];

export function addQuestion(work: Work, id: string, kind: Kind, at = work.ids.length): Work {
  const question = newQuestion(kind, namesOf(work.draft));
  return { draft: { ...work.draft, questions: insert(work.draft.questions, at, question) }, ids: insert(work.ids, at, id) };
}
/** "Hours" becomes "Hours 2", and "Hours 2" becomes "Hours 3". */
export function nextTitle(title: string, taken: readonly string[]): string {
  const base = title.replace(/ \d+$/, "");
  for (let count = 2; ; count += 1) if (!taken.includes(`${base} ${count}`)) return `${base} ${count}`;
}
export function duplicateQuestion(work: Work, id: string, copy: string): Work {
  const question = questionOf(work, id);
  if (!question) return work;
  const name = nextTitle(
    readText(question.name),
    work.draft.questions.map((one) => readText(one.name)),
  );
  const key = nameFor(name, namesOf(work.draft));
  // Where the question looks at its own answer, the copy looks at its own.
  const own = renameEverywhere({ ...work.draft, questions: [question], own: [], trials: [] }, question.key, key).questions[0];
  const at = work.ids.indexOf(id) + 1;
  return { draft: { ...work.draft, questions: insert(work.draft.questions, at, { ...own, name }) }, ids: insert(work.ids, at, copy) };
}
export function moveQuestion(work: Work, id: string, to: number): Work {
  const from = work.ids.indexOf(id);
  const place = Math.max(0, Math.min(work.ids.length - 1, to));
  if (from < 0 || from === place) return work;
  const shift = <T>(list: readonly T[]) =>
    insert(
      list.filter((_, index) => index !== from),
      place,
      list[from],
    );
  return { draft: { ...work.draft, questions: shift(work.draft.questions) }, ids: shift(work.ids) };
}
export function removeQuestion(work: Work, id: string): Work {
  if (work.ids.length < 2) return work;
  const index = work.ids.indexOf(id);
  return { draft: { ...work.draft, questions: work.draft.questions.filter((_, at) => at !== index) }, ids: work.ids.filter((one) => one !== id) };
}

export function addOption(work: Work, id: string, name: DraftText): Work {
  const question = questionOf(work, id);
  if (!question) return work;
  const key = nameFor(
    readText(name),
    question.options.map((option) => option.key),
  );
  return changeQuestion(work, id, { options: [...question.options, { key, name, price: 0 }] });
}
export function changeOption(work: Work, id: string, key: string, part: Partial<Ask["options"][number]>): Work {
  const question = questionOf(work, id);
  return question ? changeQuestion(work, id, { options: question.options.map((option) => (option.key === key ? { ...option, ...part } : option)) }) : work;
}
/** Another title for an option, and with it the word that formulas compare with. */
export function retitleOption(work: Work, id: string, key: string, title: string): Work {
  const question = questionOf(work, id);
  const option = question?.options.find((one) => one.key === key);
  if (!question || !option) return work;
  const others = question.options.filter((one) => one !== option).map((one) => one.key);
  const before = readText(option.name);
  const next = changeOption(work, id, key, { name: title });
  if (!title.trim() || (before.trim() && key !== nameFor(before, others))) return next;
  return { ...next, draft: renameOption(next.draft, question.key, key, nameFor(title, others)) };
}
export function moveOption(work: Work, id: string, key: string, by: number): Work {
  const question = questionOf(work, id);
  if (!question) return work;
  const from = question.options.findIndex((option) => option.key === key);
  const to = from + by;
  if (from < 0 || to < 0 || to >= question.options.length) return work;
  const options = [...question.options];
  options.splice(to, 0, ...options.splice(from, 1));
  return changeQuestion(work, id, { options });
}
export function removeOption(work: Work, id: string, key: string): Work {
  const question = questionOf(work, id);
  if (!question || question.options.length < 2) return work;
  const options = question.options.filter((option) => option.key !== key);
  return changeQuestion(work, id, { options, start: question.start === key ? options[0].key : question.start });
}

/** A line of one's own: a fixed amount, a share of everything above it, or a formula. */
export function addOwn(work: Work, name: string, sort: "amount" | "share"): Work {
  const line: Own<DraftText> = { key: nameFor(name, namesOf(work.draft)), name, rate: 10, formula: sort === "amount" ? "rate" : "subtotal * rate%" };
  return setDraft(work, { own: [...work.draft.own, line] });
}
export const changeOwn = (work: Work, index: number, part: Partial<Own<DraftText>>): Work => setDraft(work, { own: work.draft.own.map((line, at) => (at === index ? { ...line, ...part } : line)) });
export const removeOwn = (work: Work, index: number): Work => setDraft(work, { own: work.draft.own.filter((_, at) => at !== index) });
export function moveOwn(work: Work, index: number, by: number): Work {
  const own = [...work.draft.own];
  const to = index + by;
  if (to < 0 || to >= own.length) return work;
  own.splice(to, 0, ...own.splice(index, 1));
  return setDraft(work, { own });
}

/** Keeps an order with what it costs on this day. Without a price there is nothing to expect. */
export const keepTrial = (work: Work, name: string, answers: Answers, expected: string | undefined, day: number): Work => setDraft(work, { trials: [...work.draft.trials, { name, answers, ...(expected === undefined ? {} : { expected }), day }] });
export const changeTrial = (work: Work, index: number, part: Partial<Draft["trials"][number]>): Work => setDraft(work, { trials: work.draft.trials.map((trial, at) => (at === index ? { ...trial, ...part } : trial)) });
export const removeTrial = (work: Work, index: number): Work => setDraft(work, { trials: work.draft.trials.filter((_, at) => at !== index) });
