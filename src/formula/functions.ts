// The functions of the formula language, explained in one line each.
import { formula } from "@/engine/kit";
import { t } from "@/i18n";

const meaning = (name: string): string =>
  ({
    if: t("One amount when something is true, another when it is not"),
    min: t("The smallest of several numbers"),
    max: t("The largest of several numbers"),
    round: t("Rounds to a whole number, or to a step such as 5 or 0.05"),
    roundup: t("Rounds up: a started dozen counts as a full one"),
    rounddown: t("Rounds down: only full dozens count"),
    price: t("What another question costs at the moment"),
    weekend: t("Whether a date is a Saturday or Sunday"),
    weekday: t("The day of the week, from 1 for Monday to 7 for Sunday"),
    month: t("The month of a date, from 1 to 12"),
    daysuntil: t("How many days it is from today until a date"),
  })[name] ?? "";

export const functionList = (): { name: string; example: string; meaning: string }[] => Object.entries(formula.functions).map(([name, { example }]) => ({ name, example, meaning: meaning(name) }));
