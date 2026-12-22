"use client";
import { useMemo } from "react";
import { castles } from "@/engine/pictures";
import { t } from "@/i18n";
import { useLocale } from "@/use-locale";
import { Calculator } from "@/widget/Calculator";
import { question, sample } from "./sample";

/** Every kind of question, explained by a calculator that is made of them. */
export function Kinds() {
  const language = useLocale();
  const config = useMemo(
    () =>
      sample(language, {
        title: t("Try them all"),
        intro: t("This is a real calculator, and its questions explain themselves."),
        footer: t("All prices on this page are invented. The arithmetic is not."),
        style: "counter",
        accent: "#2a2350",
        compare: true,
        questions: [
          question("slider", "slider", { name: t("Slider"), help: t("For numbers that people feel their way to. Whoever knows the number types it into the field."), min: 1, max: 12, start: 4, way: "each", rate: 15, unit: t("hours") }),
          question("stepper", "stepper", { name: t("Stepper"), help: t("For small counts. Keep a button pressed and it goes on counting."), min: 0, max: 40, start: 2, way: "each", rate: 4.5, unit: t("people") }),
          question("number", "number", { name: t("Number"), help: t("For large quantities that nobody wants to drag. This one gets cheaper from 100 and from 500 on."), min: 1, max: 5000, start: 120, way: "volume", rate: 0.6, tiers: [{ from: 100, rate: 0.45 }, { from: 500, rate: 0.3 }] }),
          question("switch", "switch", { name: t("Switch"), help: t("Yes or no. This one makes another question appear."), start: false, way: "each", rate: 25 }),
          question("list", "list", {
            name: t("List"),
            help: t("One option from a menu. It is asked only while the switch above is on, and until then it costs nothing."),
            showIf: "switch",
            start: "short",
            way: "each",
            options: [
              { key: "short", name: t("A short menu"), price: 0 },
              { key: "long", name: t("A long menu"), price: 12 },
              { key: "endless", name: t("A menu that never ends"), price: 40 },
            ],
          }),
          question("pictures", "pictures", {
            name: t("Pictures"),
            help: t("One option from cards, with pictures of your own."),
            start: "classic",
            way: "each",
            options: [
              { key: "classic", name: t("Classic castle"), price: 95, picture: castles.classic },
              { key: "dragon", name: t("Dragon slide"), price: 140, picture: castles.dragon },
              { key: "pirate", name: t("Pirate ship"), price: 165, picture: castles.pirate },
            ],
          }),
          question("date", "date", { name: t("Date"), help: t("Formulas know weekends, months and how soon it is. This one adds 20 for a Saturday or Sunday."), start: "", way: "formula", rate: 20, formula: "if(weekend(date), rate, 0)" }),
        ],
      }),
    [language],
  );
  return (
    <div className="kinds-frame enamel">
      <Calculator config={config} />
    </div>
  );
}
