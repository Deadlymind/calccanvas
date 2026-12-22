"use client";
import { useTheme } from "next-themes";
import { useId } from "react";
import { type Style, styles } from "@/engine/config";
import { t } from "@/i18n";
import { KeyChoice } from "@/ui/fields";
import { useDesk, useSetDraft } from "../desk";

const titleOf = (style: Style): string => ({ page: t("Like the page"), classic: t("Classic"), counter: t("Counter"), night: t("Night"), poster: t("Poster"), sketch: t("Sketch") })[style];
const colours = ["#2a2350", "#cf4317", "#236856", "#0b5fa5", "#a3245c", "#8a5a00", "#3f4a5a"];

/** What the calculator wears: the clothes of the page around it, or its own. */
export function LookPanel() {
  const name = useId();
  const { config, ground, setGround } = useDesk();
  const { resolvedTheme } = useTheme();
  const set = useSetDraft();
  const own = config.accent !== "page" && !colours.includes(config.accent.toLowerCase());
  return (
    <>
      <div className="panel-part">
        <h2>{t("Look")}</h2>
        <fieldset className="looks">
          <legend className="aloud">{t("Style")}</legend>
          {styles.map((style) => (
            <label key={style} className="look">
              <input type="radio" name={`${name}-style`} className="aloud" checked={config.style === style} onChange={() => set("style", style)} />
              <span className="look-picture" data-look={style} aria-hidden="true">
                <b />
                <i />
                <i />
                <em />
              </span>
              <span>{titleOf(style)}</span>
            </label>
          ))}
        </fieldset>
        <p className="field-hint">{config.style === "page" ? t("It takes the typeface, the text colour and the background of the page you paste it into.") : t("It brings its own colours and stands on a surface of its own.")}</p>
      </div>
      <div className="panel-part">
        <h3>{t("Colour of buttons and sliders")}</h3>
        <fieldset className="swatches">
          <legend className="aloud">{t("Colour of buttons and sliders")}</legend>
          <label className="key" data-size="small">
            <input type="radio" name={`${name}-accent`} className="aloud" checked={config.accent === "page"} onChange={() => set("accent", "page")} />
            {t("Same as the links")}
          </label>
          {colours.map((colour) => (
            <label key={colour} className="swatch" style={{ background: colour }} title={colour}>
              <input type="radio" name={`${name}-accent`} className="aloud" aria-label={colour} checked={config.accent.toLowerCase() === colour} onChange={() => set("accent", colour)} />
            </label>
          ))}
          <label className="swatch swatch-own" data-on={own || undefined} title={t("Another colour")} style={own ? { background: config.accent } : undefined}>
            <input type="color" aria-label={t("Another colour")} value={config.accent === "page" ? "#2a2350" : config.accent} onChange={(event) => set("accent", event.currentTarget.value)} />
          </label>
        </fieldset>
        <p className="field-hint">{t("Where a colour would be hard to see, the calculator adjusts it a little.")}</p>
      </div>
      <div className="panel-part">
        <h3>{t("Try it on another page")}</h3>
        <KeyChoice
          bare
          label={t("Page around the calculator")}
          value={ground ?? (resolvedTheme === "dark" ? "dark" : "white")}
          options={[
            { value: "white", title: t("White") },
            { value: "dark", title: t("Dark") },
            { value: "sun", title: t("Yellow") },
          ]}
          onChange={setGround}
        />
        <p className="field-hint">{t("Only for you to look at. It does not change what you export.")}</p>
      </div>
    </>
  );
}
