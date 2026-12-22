"use client";
import { ArrowUp, ImagePlus, Plus, X } from "lucide-react";
import { useId, useRef, useState } from "react";
import type { Question } from "@/engine/config";
import { limits } from "@/engine/project";
import { t } from "@/i18n";
import { toast } from "@/kit";
import { AmountField } from "@/ui/AmountField";
import { signOf } from "@/ui/amount";
import { TextField } from "@/ui/fields";
import { closePopup, hangFrom, Popup } from "@/ui/Popup";
import { useDesk } from "../desk";
import { addOption, changeOption, changeQuestion, moveOption, removeOption, retitleOption } from "../work";
import { pictureOf } from "./picture";

/** The options of a list or of cards: each with a name, a price, and a lamp for the one it begins with. */
export function Options({ id, question }: { id: string; question: Question }) {
  const { config, change } = useDesk();
  const name = useId();
  const file = useRef<HTMLInputElement>(null);
  const [target, setTarget] = useState("");
  const sign = signOf(config.currency, config.locale);
  const pictures = question.kind === "pictures";
  const menu = `${name}-picture`;
  const take = async (picked: File | undefined) => {
    if (!picked) return;
    try {
      const picture = await pictureOf(picked);
      change((now) => changeOption(now, id, target, { picture }));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("This picture could not be read. Use a PNG, JPG, WebP, GIF or SVG file."));
    }
  };
  return (
    <div className="options">
      <ul>
        {question.options.map((option, index) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: the key of an option changes while its name is written, and the field has to stay
          <li key={index} className="option" data-pictures={pictures || undefined}>
            <label className="start-lamp" title={t("Start with “{name}”", { name: option.name })}>
              <input type="radio" name={name} className="aloud" checked={question.start === option.key} aria-label={t("Start with “{name}”", { name: option.name })} onChange={() => change((now) => changeQuestion(now, id, { start: option.key }))} />
              <span className="lamp" aria-hidden="true" />
            </label>
            {pictures ? (
              <button
                type="button"
                className="option-picture"
                aria-label={option.picture ? t("Picture of “{name}”", { name: option.name }) : t("Choose a picture for “{name}”", { name: option.name })}
                popoverTarget={option.picture ? menu : undefined}
                onClick={(event) => {
                  setTarget(option.key);
                  if (option.picture) hangFrom(event.currentTarget, menu);
                  else file.current?.click();
                }}
              >
                {option.picture ? <img src={option.picture} alt="" /> : <ImagePlus size={20} aria-hidden="true" />}
              </button>
            ) : null}
            <TextField
              bare
              className="option-name"
              label={t("Option {number}", { number: index + 1 })}
              value={option.name}
              placeholder={t("Name it")}
              onChange={(text) => change((now) => retitleOption(now, id, now.draft.questions[now.ids.indexOf(id)]?.options[index]?.key ?? option.key, text), `option-${id}-${index}`)}
            />
            <AmountField bare className="option-price" label={t("Price of “{name}”", { name: option.name })} value={option.price} {...sign} onChange={(price) => change((now) => changeOption(now, id, option.key, { price }), `price-${id}-${option.key}`)} />
            <span className="option-tools">
              <button type="button" className="icon-button" aria-label={t("Move “{name}” up", { name: option.name })} title={t("Move up")} disabled={index === 0} onClick={() => change((now) => moveOption(now, id, option.key, -1))}>
                <ArrowUp size={17} aria-hidden="true" />
              </button>
              <button type="button" className="icon-button" aria-label={t("Remove “{name}”", { name: option.name })} title={question.options.length > 1 ? t("Remove") : t("A question needs at least one option")} disabled={question.options.length < 2} onClick={() => change((now) => removeOption(now, id, option.key))}>
                <X size={17} aria-hidden="true" />
              </button>
            </span>
          </li>
        ))}
      </ul>
      {question.options.length < limits.options ? (
        <button type="button" className="link-button" onClick={() => change((now) => addOption(now, id, t("New option")))}>
          <Plus size={16} aria-hidden="true" />
          {t("Add an option")}
        </button>
      ) : (
        <p className="field-hint">{t("A question can hold up to {count} options.", { count: limits.options })}</p>
      )}
      <input
        ref={file}
        type="file"
        hidden
        accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
        onChange={(event) => {
          void take(event.currentTarget.files?.[0]);
          event.currentTarget.value = "";
        }}
      />
      <Popup id={menu} label={t("Picture")} className="menu-popup" focusFirst>
        <button
          type="button"
          onClick={() => {
            closePopup(menu);
            file.current?.click();
          }}
        >
          {t("Choose another picture")}
        </button>
        <button
          type="button"
          onClick={() => {
            closePopup(menu);
            change((now) => changeOption(now, id, target, { picture: undefined }));
          }}
        >
          {t("Remove the picture")}
        </button>
      </Popup>
    </div>
  );
}
