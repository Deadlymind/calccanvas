// The kinds of questions, in words.
import type { Kind } from "@/engine/config";
import { t } from "@/i18n";

export const kindTitle = (kind: Kind): string => ({ slider: t("Slider"), stepper: t("Stepper"), number: t("Number"), switch: t("Switch"), list: t("List"), pictures: t("Pictures"), date: t("Date") })[kind];
export const kindHint = (kind: Kind): string =>
  ({
    slider: t("Drag to a number between two ends"),
    stepper: t("Plus and minus, one step at a time"),
    number: t("A field to type a quantity"),
    switch: t("Yes or no"),
    list: t("One option from a menu"),
    pictures: t("One option from cards with pictures"),
    date: t("A day in the calendar"),
  })[kind];
