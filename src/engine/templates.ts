// Calculators to start from. Their texts are keys of the dictionary, so a
// template opens in the language of the page.
import type { Answers, Config, Option, Own, Question, Trial } from "./config";
import { math, quotes, today } from "./kit";
import { nameFor } from "./names";
import { castles } from "./pictures";
import { type Draft, type DraftText, mapTexts, settleTexts } from "./project";

const blank: Question = { key: "", kind: "slider", name: "", help: "", min: 0, max: 10, step: 1, unit: "", start: 0, way: "each", rate: 0, tiers: [], above: false, formula: "", options: [], showIf: "" };
const ask = (key: string, name: string, about: Partial<Question>): Question => ({ ...blank, key, name, ...about });
const option = (key: string, name: string, price: number, picture?: string): Option => ({ key, name, price, ...(picture ? { picture } : {}) });
const rest = { fee: 0, own: [] as Own[], minimum: 0, discount: 0, threshold: 0, tax: 0, taxed: false, deposit: 0, compare: false, footer: "", request: { way: "off" as const, mail: "", address: "", phone: false, note: false }, trials: [] as Trial[] };

export type TemplateId = "castle" | "photography" | "website" | "event" | "shirts" | "move" | "blank";
type Template = { name: string; config: Config };

export const templates: Record<TemplateId, Template> = {
  castle: {
    name: "Castle hire",
    config: {
      ...rest,
      version: 2,
      title: "Price your party",
      intro: "Bounce & Sons brings the castle, blows it up and takes it away again.",
      footer: "Delivery and setting up are included within 20 miles.",
      currency: "GBP",
      style: "page",
      accent: "page",
      compare: true,
      questions: [
        ask("castle", "Castle", {
          kind: "pictures",
          start: "dragon",
          options: [option("classic", "Classic castle", 95, castles.classic), option("dragon", "Dragon slide", 140, castles.dragon), option("pirate", "Pirate ship", 165, castles.pirate)],
        }),
        ask("hours", "Hours", { min: 2, max: 10, start: 5, unit: "hours", way: "formula", rate: 15, formula: "rate * max(0, hours - 3)", help: "The first three hours are included." }),
        ask("children", "Children", { kind: "stepper", min: 4, max: 40, start: 18, unit: "children", way: "none", help: "One helper joins you for every 12 children." }),
        ask("popcorn", "Popcorn machine", { kind: "switch", start: true, way: "formula", rate: 0.8, formula: "30 + rate * children", help: "With a bag of corn for each child." }),
        ask("generator", "Generator", { kind: "switch", start: false, rate: 45, help: "For fields and beaches without a socket." }),
        ask("weekend", "On a weekend", { kind: "switch", start: true, way: "none" }),
      ],
      own: [
        { key: "helpers", name: "Helpers", rate: 35, formula: "rate * roundup(children / 12)" },
        { key: "surcharge", name: "Weekend surcharge", rate: 20, formula: "if(weekend, subtotal * rate%, 0)" },
      ],
      trials: [
        { name: "Garden party", answers: { castle: "classic", hours: 3, children: 10, popcorn: false, generator: false, weekend: true } },
        { name: "School fair", answers: { castle: "pirate", hours: 8, children: 40, popcorn: true, generator: true, weekend: false } },
      ],
    },
  },
  photography: {
    name: "Photography",
    config: {
      ...rest,
      version: 2,
      title: "Plan your shoot",
      intro: "Build your own photo package.",
      footer: "Includes a planning call and an online gallery.",
      currency: "USD",
      style: "classic",
      accent: "#904b32",
      fee: 180,
      discount: 10,
      threshold: 1200,
      questions: [
        ask("hours", "Hours of coverage", { min: 1, max: 12, start: 4, rate: 125 }),
        ask("photos", "Retouched photos", { max: 60, start: 15, rate: 12 }),
        ask("delivery", "Delivery", { kind: "list", start: "gallery", options: [option("gallery", "Online gallery", 0), option("album", "Linen album", 250), option("prints", "Box of prints", 145)] }),
        ask("express", "48-hour turnaround", { kind: "switch", start: false, rate: 120 }),
      ],
      trials: [{ name: "Wedding", answers: { hours: 10, photos: 60, delivery: "album", express: false } }],
    },
  },
  website: {
    name: "Website",
    config: {
      ...rest,
      version: 2,
      title: "Website cost estimate",
      intro: "Custom development for your business.",
      footer: "This estimate covers the cost of building the website. Hosting is billed separately.",
      currency: "EUR",
      style: "classic",
      accent: "#4d55c3",
      fee: 600,
      questions: [
        ask("pages", "Pages", { min: 1, max: 30, start: 5, rate: 130 }),
        ask("cms", "Content management", { kind: "switch", start: true, rate: 360 }),
        ask("shop", "E-commerce", { kind: "switch", start: false, rate: 1300 }),
        ask("products", "Products to enter", { kind: "stepper", max: 500, step: 10, start: 20, rate: 4, showIf: "shop", help: "Text and pictures come from you." }),
        ask("training", "Training hours", { max: 10, start: 2, rate: 45 }),
      ],
      trials: [{ name: "Small shop", answers: { pages: 8, cms: true, shop: true, products: 60, training: 2 } }],
    },
  },
  event: {
    name: "Event",
    config: {
      ...rest,
      version: 2,
      title: "Dinner on the terrace",
      intro: "A seasonal menu for your guests.",
      footer: "Venue hire is included.",
      currency: "GBP",
      style: "classic",
      accent: "#236856",
      fee: 100,
      discount: 5,
      threshold: 2000,
      questions: [
        ask("guests", "Guests", { min: 5, max: 150, start: 25, rate: 45 }),
        ask("music", "Live music", { kind: "switch", start: false, rate: 250 }),
        ask("flowers", "Flower arrangements", { max: 20, start: 4, rate: 35 }),
      ],
      trials: [{ name: "Full terrace", answers: { guests: 150, music: true, flowers: 20 } }],
    },
  },
  shirts: {
    name: "Printed T-shirts",
    config: {
      ...rest,
      version: 2,
      title: "Printed T-shirts",
      intro: "The more you print, the less each one costs.",
      footer: "The set-up of the screens is included. We check every file before we print it.",
      currency: "EUR",
      style: "poster",
      accent: "#c2264b",
      minimum: 120,
      questions: [
        ask("shirts", "T-shirts", { kind: "number", min: 1, max: 1000, start: 60, unit: "pieces", way: "volume", rate: 14.5, tiers: [{ from: 25, rate: 11.9 }, { from: 100, rate: 8.4 }, { from: 250, rate: 6.9 }], help: "Prices drop at 25, 100 and 250 pieces." }),
        ask("colours", "Print colours", { kind: "stepper", min: 1, max: 6, start: 2, way: "formula", rate: 0.6, formula: "rate * (colours - 1) * shirts", help: "The first colour is included." }),
        ask("fabric", "Fabric", { kind: "list", start: "cotton", way: "formula", options: [option("cotton", "Cotton", 0), option("organic", "Organic cotton", 2.4), option("sport", "Quick-drying", 3.1)], formula: "rate * shirts" }),
        ask("sleeve", "Print on the sleeve", { kind: "switch", start: false, way: "formula", rate: 1.8, formula: "rate * shirts" }),
        ask("needed", "Needed by", { kind: "date", start: "", way: "none", help: "In less than ten days it becomes an express order." }),
      ],
      own: [{ key: "express", name: "Express order", rate: 25, formula: "if(daysuntil(needed) < 10, subtotal * rate%, 0)" }],
      trials: [{ name: "Football team", answers: { shirts: 24, colours: 3, fabric: "sport", sleeve: true, needed: "" } }],
    },
  },
  move: {
    name: "House move",
    config: {
      ...rest,
      version: 2,
      title: "What does the move cost?",
      intro: "A few questions about the flat, one about the piano.",
      footer: "The price covers fuel, blankets and careful hands. Plants travel in the front seat.",
      currency: "EUR",
      style: "counter",
      accent: "#2a2350",
      minimum: 280,
      deposit: 20,
      questions: [
        ask("rooms", "Rooms", { kind: "stepper", min: 1, max: 12, start: 3, rate: 145 }),
        ask("distance", "Distance", { kind: "number", min: 1, max: 1500, start: 40, unit: "km", way: "volume", above: true, rate: 2.2, tiers: [{ from: 50, rate: 1.6 }, { from: 200, rate: 1.1 }], help: "The first 50 km cost the most, long journeys get cheaper." }),
        ask("floor", "Floor", { min: 0, max: 8, start: 2, way: "none", help: "0 is the ground floor." }),
        ask("lift", "There is a lift", { kind: "switch", start: false, way: "none", showIf: "floor > 0" }),
        ask("piano", "Piano", { kind: "switch", start: false, way: "formula", rate: 160, formula: "rate + if(lift, 0, 40 * floor)", help: "It gets its own two people." }),
        ask("day", "Moving day", { kind: "date", start: "", way: "none" }),
      ],
      own: [
        { key: "stairs", name: "Stairs", rate: 25, formula: "if(lift, 0, rate * floor * rooms)" },
        { key: "saturday", name: "Weekend surcharge", rate: 90, formula: "if(weekend(day), rate, 0)" },
      ],
      trials: [{ name: "Student flat", answers: { rooms: 1, distance: 12, floor: 4, lift: false, piano: false, day: "" } }],
    },
  },
  blank: {
    name: "Blank",
    config: {
      ...rest,
      version: 2,
      title: "Your calculator",
      intro: "",
      currency: "EUR",
      style: "page",
      accent: "page",
      questions: [ask("quantity", "Quantity", { min: 1, max: 20, start: 1, rate: 10 })],
    },
  },
};
export const templateIds = Object.keys(templates) as TemplateId[];

/** Plain decimals of what an order costs, to compare it with later. Nothing when a formula fails for it. */
export function totalOf(config: Config, answers: Answers, day = today()): string | undefined {
  const { total, faults } = quotes.open(config, answers, day).quote();
  return faults.length ? undefined : math.plain(math.over(math.make(total), math.make(10n ** BigInt(quotes.digitsOf(config.currency)))));
}
const key = (text: string): DraftText => (text ? { key: text } : "");
/** A fresh project from a template, with today's totals of its sample orders. */
export function fromTemplate(id: TemplateId): Draft {
  const { config } = templates[id];
  return mapTexts({ ...config, trials: config.trials.map((trial) => ({ ...trial, expected: totalOf(config, trial.answers), day: today() })) }, key);
}
export const templateTotal = (id: TemplateId): string => {
  const { config } = templates[id];
  return quotes.moneyOf(config.currency, settleTexts(fromTemplate(id), "en").locale)(quotes.open(config, quotes.begin(config), today()).quote().total);
};

/** A new question with sensible settings for its kind. */
export function newQuestion(kind: Question["kind"], taken: readonly string[]): Question<DraftText> {
  const names: Record<Question["kind"], string> = { slider: "How many?", stepper: "How many people?", number: "Quantity", switch: "An extra", list: "Which one?", pictures: "Which one do you like?", date: "Which day?" };
  const choice = kind === "list" || kind === "pictures";
  const options = choice ? [option("standard", "Standard", 0), option("premium", "Premium", 50)] : [];
  const question = ask(nameFor(names[kind], taken), names[kind], { kind, options, rate: choice ? 0 : 10, way: kind === "date" ? "none" : "each", start: kind === "switch" ? false : choice ? "standard" : kind === "date" ? "" : 1, max: kind === "number" ? 1000 : 10 });
  return { ...question, name: { key: question.name }, options: question.options.map((one) => ({ ...one, name: { key: one.name } })) } as Question<DraftText>;
}
