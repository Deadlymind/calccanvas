"use client";
import { ArrowUp, Plus, Trash2 } from "lucide-react";
import type { Own } from "@/engine/config";
import { math, quotes } from "@/engine/kit";
import { currencies, locales } from "@/engine/money";
import { limits } from "@/engine/project";
import { t } from "@/i18n";
import { AmountField } from "@/ui/AmountField";
import { signOf } from "@/ui/amount";
import { SelectField, SwitchKey, TextField } from "@/ui/fields";
import { useLocale } from "@/use-locale";
import { useDesk, useSetDraft } from "../desk";
import { addOwn, changeOwn, moveOwn, removeOwn } from "../work";
import { FormulaEditor } from "./FormulaEditor";

type Sort = "amount" | "share" | "formula";
const formulas = { amount: "rate", share: "subtotal * rate%" } as const;
/** Two formulas are so common that nobody should have to read them. */
const sortOf = (line: Own): Sort => {
  const plain = line.formula.replace(/\s/g, "");
  return plain === "rate" ? "amount" : plain === "subtotal*rate%" ? "share" : "formula";
};

/** Everything about the bill that does not belong to one question. */
export function MoneyPanel() {
  const language = useLocale();
  const { work, config } = useDesk();
  const set = useSetDraft();
  const sign = signOf(config.currency, config.locale);
  const names = new Intl.DisplayNames([language], { type: "currency" });
  const places = new Intl.DisplayNames([language], { type: "language" });
  const example = (locale?: string) => new Intl.NumberFormat(locale, { style: "currency", currency: config.currency }).format(1234.5);
  return (
    <>
      <div className="panel-part">
        <h2>{t("Money")}</h2>
        <SelectField label={t("Currency")} value={config.currency} options={currencies.map((code) => [code, `${code}, ${names.of(code) ?? code}`] as const)} onChange={(currency) => set("currency", currency)} />
        <SelectField
          label={t("Number format")}
          value={work.draft.locale ?? ""}
          options={[["", t("Automatic, {example}", { example: example(config.locale) })], ...locales.map((code) => [code, `${places.of(code) ?? code}, ${example(code)}`] as const)]}
          onChange={(locale) => set("locale", locale || undefined)}
        />
      </div>
      <div className="panel-part">
        <h3>{t("On every order")}</h3>
        <div className="boxes">
          <AmountField label={t("Base fee")} value={config.fee} min={0} {...sign} onChange={(fee) => set("fee", fee)} />
          <AmountField label={t("Minimum order")} value={config.minimum} min={0} {...sign} onChange={(minimum) => set("minimum", minimum)} />
        </div>
        <p className="field-hint">{t("Smaller orders are raised to the minimum.")}</p>
      </div>
      <OwnLines />
      <div className="panel-part">
        <h3>{t("Discount")}</h3>
        <div className="boxes">
          <AmountField label={t("Discount (%)")} value={config.discount} min={0} max={100} after="%" onChange={(discount) => set("discount", discount)} />
          <AmountField label={t("From an amount of")} value={config.threshold} min={0} {...sign} onChange={(threshold) => set("threshold", threshold)} />
        </div>
      </div>
      <div className="panel-part">
        <h3>{t("Tax and deposit")}</h3>
        <div className="boxes">
          <AmountField label={t("Tax (%)")} value={config.tax} min={0} max={100} after="%" onChange={(tax) => set("tax", tax)} />
          <AmountField label={t("Deposit (%)")} value={config.deposit} min={0} max={100} after="%" onChange={(deposit) => set("deposit", deposit)} />
        </div>
        <SwitchKey on={config.taxed} onChange={(taxed) => set("taxed", taxed)}>
          {t("The prices already include the tax")}
        </SwitchKey>
        <p className="field-hint">{t("The discount comes off first, then the tax is worked out, and the deposit is a share of the total.")}</p>
      </div>
    </>
  );
}

function OwnLines() {
  const { work, config, written, change } = useDesk();
  const sign = signOf(config.currency, config.locale);
  const { lines } = written.quote;
  return (
    <div className="panel-part">
      <h3>{t("Your own lines")}</h3>
      <p>{t("Supplements, fees and reductions that depend on the answers.")}</p>
      <ul className="own-lines">
        {config.own.map((line, index) => {
          const at = lines.findIndex((one) => one.from === "own" && one.key === line.key);
          const above = lines.slice(0, Math.max(0, at)).reduce((sum, one) => sum + one.amount, 0n);
          const sort = sortOf(line);
          return (
            // biome-ignore lint/suspicious/noArrayIndexKey: a line has no mark of its own, and its fields stay with their place
            <li key={index}>
              <div className="own-head">
                <TextField label={t("Name on the estimate")} value={line.name} onChange={(name) => change((now) => changeOwn(now, index, { name }), `own-name-${index}`)} />
                <button type="button" className="icon-button" aria-label={t("Move “{name}” up", { name: line.name })} title={t("Move up")} disabled={index === 0} onClick={() => change((now) => moveOwn(now, index, -1))}>
                  <ArrowUp size={18} aria-hidden="true" />
                </button>
                <button type="button" className="icon-button" aria-label={t("Remove “{name}”", { name: line.name })} title={t("Remove")} onClick={() => change((now) => removeOwn(now, index))}>
                  <Trash2 size={18} aria-hidden="true" />
                </button>
              </div>
              <div className="boxes">
                <SelectField
                  label={t("It is")}
                  value={sort}
                  options={[
                    ["amount", t("a fixed amount")],
                    ["share", t("a percentage")],
                    ["formula", t("a formula")],
                  ]}
                  onChange={(next) => change((now) => changeOwn(now, index, { formula: next === "formula" ? `${line.formula.trim() === "rate" ? "if(rate > 0, rate, 0)" : "if(subtotal > 0, subtotal * rate%, 0)"}` : formulas[next as "amount" | "share"] }))}
                />
                <AmountField label={sort === "share" ? t("Of everything above") : t("Rate")} value={line.rate} {...(sort === "share" ? { after: "%" } : sort === "amount" ? sign : {})} onChange={(rate) => change((now) => changeOwn(now, index, { rate }), `own-rate-${index}`)} />
              </div>
              {sort === "formula" ? (
                <FormulaEditor
                  where={`${line.key}.own`}
                  value={line.formula}
                  onChange={(formula) => change((now) => changeOwn(now, index, { formula }), `own-formula-${index}`)}
                  rate={math.from(line.rate)}
                  subtotal={above}
                  result={at < 0 ? undefined : lines[at].lost ? "?" : quotes.moneyOf(config.currency, config.locale)(lines[at].amount)}
                />
              ) : null}
            </li>
          );
        })}
      </ul>
      {work.draft.own.length < limits.own ? (
        <div className="link-row">
          <button type="button" className="link-button" onClick={() => change((now) => addOwn(now, t("Service fee"), "amount"))}>
            <Plus size={16} aria-hidden="true" />
            {t("Add an amount")}
          </button>
          <button type="button" className="link-button" onClick={() => change((now) => addOwn(now, t("Supplement"), "share"))}>
            <Plus size={16} aria-hidden="true" />
            {t("Add a percentage")}
          </button>
        </div>
      ) : null}
    </div>
  );
}
