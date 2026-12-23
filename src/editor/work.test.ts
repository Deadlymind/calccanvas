import { describe, expect, it } from "vitest";
import { quotes } from "../engine/kit";
import { check, settleTexts } from "../engine/project";
import { fromTemplate } from "../engine/templates";
import * as work from "./work";

const castle = work.opened(fromTemplate("castle"));
const id = (key: string, from = castle) => from.ids[from.draft.questions.findIndex((question) => question.key === key)];
const config = (now: work.Work) => settleTexts(now.draft, "en");
const total = (now: work.Work) => quotes.open(config(now), quotes.begin(config(now)), 20_000).quote().total;

describe("names", () => {
  it("follow the title into every formula", () => {
    let now = work.retitle(castle, id("children"), "Small guests");
    expect(now.draft.own[0].formula).toBe("rate * roundup(small_guests / 12)");
    expect(now.draft.trials[0].answers.small_guests).toBe(10);
    // An empty title in between does not lose the thread.
    now = work.retitle(work.retitle(now, id("children"), ""), id("children"), "Kids");
    expect(now.draft.questions[2].key).toBe("kids");
    expect(total(now)).toBe(total(castle));
  });
  it("stay when somebody chose them", () => {
    const named = work.rekey(castle, id("children"), "heads");
    expect(work.retitle(named, id("children"), "Kids").draft.questions[2].key).toBe("heads");
  });
  it("of options follow too, unless somebody chose them", () => {
    const more = work.addOption(castle, id("castle"), "New option");
    const own = work.changeOwn(more, 1, { formula: 'if(castle = "new_option" or “New_Option” = castle, 25, 0) + if(castle = "dragon", 1, 0)' });
    const now = work.retitleOption(work.changeQuestion(own, id("castle"), { start: "new_option" }), id("castle"), "new_option", "Slimy slug");
    expect(now.draft.own[1].formula).toBe('if(castle = "slimy_slug" or "slimy_slug" = castle, 25, 0) + if(castle = "dragon", 1, 0)');
    expect(now.draft.questions[0].start).toBe("slimy_slug");
    expect(work.retitleOption(castle, id("castle"), "dragon", "Slimy slug").draft.questions[0].options[1]).toMatchObject({ key: "dragon", name: "Slimy slug" });
  });
});

describe("questions", () => {
  it("are added, copied, moved and removed", () => {
    let now = work.addQuestion(castle, "new", "date", 1);
    expect([now.ids[1], now.draft.questions[1].kind, now.draft.questions.length]).toEqual(["new", "date", 7]);
    now = work.duplicateQuestion(now, id("hours"), "copy");
    expect(now.draft.questions[3]).toMatchObject({ key: "hours_2", name: "Hours 2", formula: "rate * max(0, hours_2 - 3)" });
    now = work.moveQuestion(now, "copy", 0);
    expect([now.ids[0], now.draft.questions[0].key]).toEqual(["copy", "hours_2"]);
    now = work.removeQuestion(work.removeQuestion(now, "copy"), "new");
    expect(now).toEqual(castle);
    expect(check(config(now))).toEqual(config(castle));
  });
  it("become another kind and keep what fits", () => {
    const hours = work.changeKind(castle, id("hours"), "stepper").draft.questions[1];
    expect(hours).toMatchObject({ kind: "stepper", max: 10, start: 5, way: "formula" });
    const list = work.changeKind(castle, id("hours"), "list").draft.questions[1];
    expect([list.start, list.options.length]).toEqual(["standard", 2]);
    const pieces = work.changeQuestion(castle, id("hours"), { way: "volume" });
    expect(work.changeKind(pieces, id("hours"), "switch").draft.questions[1]).toMatchObject({ way: "each", start: false });
    expect(work.changeKind(pieces, id("hours"), "date").draft.questions[1]).toMatchObject({ way: "none", start: "" });
    for (const kind of ["slider", "stepper", "number", "switch", "list", "pictures", "date"] as const) expect(check(config(work.changeKind(castle, id("castle"), kind))).questions[0].kind).toBe(kind);
  });
  it("never lose their last option or the last question", () => {
    let now = castle;
    for (const key of ["dragon", "classic", "pirate"]) now = work.removeOption(now, id("castle"), key);
    expect(now.draft.questions[0].options.map((option) => option.key)).toEqual(["pirate"]);
    expect(now.draft.questions[0].start).toBe("pirate");
    for (const one of castle.ids) now = work.removeQuestion(now, one);
    expect(now.ids).toEqual([castle.ids[5]]);
  });
  it("keep a starting value that is possible", () => {
    expect(work.changeQuestion(castle, id("hours"), { max: 4 }).draft.questions[1].start).toBe(4);
  });
});

it("moves and removes lines and orders", () => {
  let now = work.addOwn(castle, "Cleaning", "share");
  expect(now.draft.own[2]).toEqual({ key: "cleaning", name: "Cleaning", rate: 10, formula: "subtotal * rate%" });
  now = work.moveOwn(now, 2, -1);
  expect(now.draft.own.map((line) => line.key)).toEqual(["helpers", "cleaning", "surcharge"]);
  expect(work.moveOwn(now, 0, -1)).toBe(now);
  now = work.removeOwn(now, 1);
  expect(now.draft.own).toEqual(castle.draft.own);
  now = work.keepTrial(now, "Rainy day", {}, "1.00", 20_000);
  now = work.changeTrial(now, 2, { expected: "2.00" });
  expect(now.draft.trials[2]).toEqual({ name: "Rainy day", answers: {}, expected: "2.00", day: 20_000 });
  // Without a price there is nothing to expect.
  expect(work.keepTrial(now, "Too many", {}, undefined, 20_000).draft.trials[3]).toEqual({ name: "Too many", answers: {}, day: 20_000 });
  expect(work.removeTrial(now, 2).draft.trials).toEqual(castle.draft.trials);
});

it("counts copies on", () => {
  expect([work.nextTitle("Hours", []), work.nextTitle("Hours 2", ["Hours 2", "Hours 3"])]).toEqual(["Hours 2", "Hours 4"]);
});
