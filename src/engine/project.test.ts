import { afterEach, expect, it } from "vitest";
import { setDictionary } from "../i18n";
import { quotes } from "./kit";
import { check, checkDraft, openProject, readParted, settleTexts, writeProject } from "./project";
import { fromTemplate, newQuestion, templateIds, templates } from "./templates";

afterEach(() => setDictionary("en", {}));

/** A project as version 1 saved it. */
const old = {
  title: "Plan your shoot",
  intro: "Build your own photo package.",
  currency: "USD",
  color: "#904b32",
  fee: 180,
  discount: 10,
  threshold: 1200,
  tax: 0,
  items: [
    { name: "Hours of coverage", kind: "slider", min: 1, max: 12, amount: 4, rate: 125, choices: [{ name: "Standard", price: 0 }] },
    { name: "Retouched photos", kind: "slider", min: 0, max: 60, amount: 15, rate: 12, choices: [{ name: "Standard", price: 0 }] },
    { name: "Delivery", kind: "select", min: 0, max: 10, amount: 1, rate: 0, choices: [{ name: "Online gallery", price: 0 }, { name: "Linen album", price: 250 }] },
    { name: "48-hour turnaround", kind: "toggle", min: 0, max: 10, amount: 1, rate: 120, choices: [{ name: "Standard", price: 0 }] },
  ],
  footer: "Includes a planning call and an online gallery.",
};

it("opens projects of the first version with the same total", () => {
  const project = openProject(JSON.stringify(old));
  expect(project.questions.map(({ key, kind, start }) => [key, kind, start])).toEqual([["hours_of_coverage", "slider", 4], ["retouched_photos", "slider", 15], ["delivery", "list", "linen_album"], ["hour_turnaround", "switch", true]]);
  // 180 + 4 × 125 + 15 × 12 + 250 + 120 = 1230, less a tenth because it is above 1200.
  expect(quotes.open(project, quotes.begin(project), 1).quote().total).toBe(110700n);
});

it("reads back what it writes, for every template", () => {
  for (const id of templateIds) {
    const project = settleTexts(fromTemplate(id), "en");
    expect(openProject(writeProject(project))).toEqual(project);
  }
});

it("explains what is wrong with a file", () => {
  const good = settleTexts(fromTemplate("event"), "en");
  const cases: [unknown, string][] = [
    [[], "This file holds no calculator. Open a .json file that CalcCanvas saved."],
    [{ ...good, version: 3 }, "This project comes from a newer CalcCanvas. Reload the page and open it again."],
    [{ ...good, questions: [] }, "This calculator has no questions. Add at least one."],
    [{ ...good, currency: "???" }, "The currency “???” is not one that CalcCanvas knows."],
    [{ ...good, discount: 101 }, "“Discount (%)” needs a number from 0 to 100."],
    [{ ...good, deposit: 110 }, "“Deposit (%)” needs a number from 0 to 100."],
    [{ ...good, title: " " }, "“Title” has no text. Give it one."],
    [{ ...good, locale: "invalid" }, "The number format “invalid” is not one that CalcCanvas knows."],
    [{ ...good, questions: [{ ...good.questions[0], min: 5, max: 5 }] }, "“Guests” needs a smallest value below its largest one."],
    [{ ...good, intro: "可".repeat(5001) }, "“Introduction” has to be a text of up to 5000 characters."],
  ];
  for (const [file, text] of cases) expect(() => check(file)).toThrow(text);
  expect(() => openProject("{")).toThrow("This file is damaged or is not a project.");
});

it("keeps dangerous addresses and foreign pictures out", () => {
  const good = settleTexts(fromTemplate("castle"), "en");
  const [castle, ...rest] = good.questions;
  const project = check({
    ...good,
    accent: "page",
    request: { way: "form", address: "javascript:alert(1)", mail: "a@b.example?bcc=x@y.example" },
    questions: [{ ...castle, options: [{ key: "a", name: "A", price: 1, picture: "https://example.com/track.png" }] }, ...rest],
  });
  expect(project.request).toMatchObject({ mail: "", address: "" });
  expect(project.questions[0].options[0].picture).toBeUndefined();
});

it("reads on which day an order was kept, and does without when that is nonsense", () => {
  const good = settleTexts(fromTemplate("castle"), "en");
  const days = [20_000, undefined, "soon", 1.5, 1e9].map((day) => check({ ...good, trials: [{ ...good.trials[0], day }] }).trials[0].day);
  expect(days).toEqual([20_000, undefined, undefined, undefined, undefined]);
});

it("translates template texts until somebody edits them", () => {
  setDictionary("fr", { "Plan your shoot": "Planifiez votre séance photo", "Hours of coverage": "Durée de la séance en heures", Save: "Enregistrer" });
  const draft = fromTemplate("photography");
  const edited = { ...draft, title: "Plan your shoot", questions: [draft.questions[0], { ...draft.questions[1], name: "Save" }] };
  const french = settleTexts(checkDraft(JSON.parse(JSON.stringify(edited))), "fr");
  expect([french.title, french.questions[0].name, french.questions[1].name, french.locale]).toEqual(["Plan your shoot", "Durée de la séance en heures", "Save", "fr-FR"]);
  setDictionary("en", {});
  expect(settleTexts(draft, "en")).toMatchObject({ title: templates.photography.config.title, locale: "en-US" });
});

it("adds questions of every kind that work at once", () => {
  const base = fromTemplate("blank");
  for (const kind of ["slider", "stepper", "number", "switch", "list", "pictures", "date"] as const) {
    const question = newQuestion(kind, ["quantity"]);
    const project = settleTexts({ ...base, questions: [...base.questions, question] }, "en");
    expect(check(project)).toEqual(project);
    expect(quotes.open(project, quotes.begin(project), 1).quote().faults).toEqual([]);
  }
});

it("lets a long word part on a narrow key and nowhere else", () => {
  setDictionary("de", { "Dragon slide": "Drachen\u00adrutsche" });
  const opened = fromTemplate("castle");
  const parted = opened.questions.flatMap((question) => question.options.map((option) => readParted(option.name)));
  expect(parted).toContain("Drachen\u00adrutsche");
  const saved = writeProject(settleTexts(opened, "de"));
  expect(saved).toContain("Drachenrutsche");
  expect(saved).not.toContain("\u00ad");
});
