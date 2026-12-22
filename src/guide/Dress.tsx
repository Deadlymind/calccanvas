"use client";
import { Copy } from "lucide-react";
import { type CSSProperties, useId, useMemo, useState } from "react";
import { t } from "@/i18n";
import { copy } from "@/kit";
import { Fader } from "@/ui/Fader";
import { KeyChoice } from "@/ui/fields";
import { useLocale } from "@/use-locale";
import { Calculator } from "@/widget/Calculator";
import { question, sample } from "./sample";

const colours = ["#0b5fa5", "#c2134e", "#1f7a4d", "#7a4a00"] as const;
const fonts = { page: "", Georgia: "Georgia, serif", "Courier New": '"Courier New", monospace' };
type Font = keyof typeof fonts;

/** A page with a calculator on it, and the three settings a page can make for it. */
export function Dress() {
  const language = useLocale();
  const id = useId();
  const [colour, setColour] = useState<(typeof colours)[number]>(colours[0]);
  const [corner, setCorner] = useState(8);
  const [font, setFont] = useState<Font>("page");
  const config = useMemo(
    () =>
      sample(language, {
        title: t("A table for tonight"),
        intro: t("Bread is on the house."),
        questions: [
          question("guests", "stepper", { name: t("Guests"), max: 12, start: 4, way: "each", rate: 28 }),
          question("window", "switch", { name: t("By the window"), start: true, way: "each", rate: 10 }),
          question("hours", "slider", { name: t("Hours"), max: 5, start: 2, way: "none" }),
        ],
      }),
    [language],
  );
  const nameOf = { "#0b5fa5": t("Blue"), "#c2134e": t("Raspberry"), "#1f7a4d": t("Green"), "#7a4a00": t("Brown") };
  const settings = { "--calc-accent": colour, "--calc-radius": `${corner}px`, ...(fonts[font] ? { "--calc-font": fonts[font] } : {}) };
  const code = `[data-calccanvas] {\n${Object.entries(settings)
    .map(([name, value]) => `  ${name}: ${value};`)
    .join("\n")}\n}`;
  return (
    <div className="dress" data-user-content="">
      <div className="dress-controls bench enamel">
        <fieldset className="dress-colours">
          <legend>{t("Colour")}</legend>
          {colours.map((one) => (
            <label key={one} className="dress-colour" style={{ background: one }}>
              <input type="radio" name={`${id}-colour`} className="aloud" aria-label={nameOf[one]} checked={one === colour} onChange={() => setColour(one)} />
            </label>
          ))}
        </fieldset>
        <div className="dress-corners">
          <label htmlFor={id}>{t("Corners")}</label>
          <Fader id={id} value={corner} min={0} max={24} text={`${corner} px`} onChange={setCorner} />
        </div>
        <KeyChoice label={t("Typeface")} value={font} options={[{ value: "page", title: t("Like the page") }, { value: "Georgia", title: "Georgia" }, { value: "Courier New", title: "Courier New" }]} onChange={setFont} />
        <pre className="dress-code" translate="no" dir="ltr">
          <code>{code}</code>
        </pre>
        <button type="button" className="key" data-tone="action" onClick={() => void copy(code, t("Copied the CSS"))}>
          <Copy size={19} aria-hidden="true" />
          {t("Copy CSS")}
        </button>
      </div>
      <div className="dress-page" style={settings as CSSProperties}>
        <Calculator config={config} place={code} />
      </div>
    </div>
  );
}
