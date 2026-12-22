// Small calculators for the manual. Everything it shows is worked out by the
// engine, not written down.
import type { Config, Kind, Question } from "@/engine/config";
import { settleTexts } from "@/engine/project";
import { fromTemplate } from "@/engine/templates";

const plain = fromTemplate("blank");
export const sample = (language: string, about: Partial<Config>): Config => ({ ...settleTexts({ ...plain, currency: "GBP" }, language), ...about });
export const question = (key: string, kind: Kind, about: Partial<Question>): Question => ({ key, kind, name: "", help: "", min: 1, max: 10, step: 1, unit: "", start: 1, way: "none", rate: 0, tiers: [], above: false, formula: "", options: [], showIf: "", ...about });
