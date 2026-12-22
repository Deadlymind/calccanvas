"use client";
import { useMemo, useState } from "react";
import { quotes } from "@/engine/kit";
import { t } from "@/i18n";
import { KeyChoice, SwitchKey } from "@/ui/fields";
import { Steps } from "@/ui/Steps";
import { useLocale } from "@/use-locale";
import { question, sample } from "./sample";

/** Questions that come and go with three answers. */
export function Waits() {
  const language = useLocale();
  const [castle, setCastle] = useState("classic");
  const [guests, setGuests] = useState(14);
  const [delivery, setDelivery] = useState(true);
  const config = useMemo(
    () =>
      sample(language, {
        questions: [
          question("castle", "list", {
            options: [
              { key: "classic", name: t("Classic castle"), price: 0 },
              { key: "dragon", name: t("Dragon slide"), price: 0 },
              { key: "pirate", name: t("Pirate ship"), price: 0 },
            ],
          }),
          question("guests", "stepper", { max: 60 }),
          question("delivery", "switch", {}),
        ],
      }),
    [language],
  );
  const books = quotes.open(config, { castle, guests, delivery }, 0);
  const waiting = [
    { says: t("How many eye patches do you need?"), condition: 'castle = "pirate"' },
    { says: t("Shall we send a second helper?"), condition: "guests > 20" },
    { says: t("Is there room for a longer plank?"), condition: 'castle = "pirate" and guests > 20' },
    { says: t("How many stairs are there on the way?"), condition: "delivery" },
    { says: t("Does a rolled-up castle fit into your car?"), condition: "not delivery" },
  ];
  return (
    <div className="bench enamel" data-user-content="">
      <KeyChoice label={t("Castle")} value={castle} options={config.questions[0].options.map(({ key, name }) => ({ value: key, title: name }))} onChange={setCastle} />
      <div className="waits-more">
        <Steps name={t("Guests")} value={guests} min={1} max={60} onChange={setGuests} />
        <SwitchKey on={delivery} onChange={setDelivery}>
          {t("Delivery")}
        </SwitchKey>
      </div>
      <ul className="waits">
        {waiting.map(({ says, condition }) => {
          const asked = books.trace(condition, {}, () => undefined) === true;
          return (
            <li key={condition} data-asked={asked || undefined}>
              <strong>{says}</strong>
              <code translate="no" dir="ltr">
                {condition}
              </code>
              <span>{asked ? t("Asked") : t("Waiting")}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
