"use client";
import { Copy, Minus, Plus, RotateCcw } from "lucide-react";
import { type CSSProperties, type ReactNode, useId } from "react";
import { handOver } from "@/editor/handover";
import { math, quotes, today } from "@/engine/kit";
import { t } from "@/i18n";
import { copy } from "@/kit";
import { AmountField } from "@/ui/AmountField";
import { signOf } from "@/ui/amount";
import { Display } from "@/ui/Display";
import { Fader } from "@/ui/Fader";
import { useLocale } from "@/use-locale";
import { wordsOf } from "@/widget/words";
import { type Shop, useShop } from "./shop";
import "@/ui/steps.css";
import "./till.css";

const question = ({ config }: Shop, key: string) => {
  const found = config.questions.find((one) => one.key === key);
  if (!found) throw new Error(`The sample has no question called ${key}.`);
  return found;
};

function Castles() {
  const shop = useShop();
  const { options, name } = question(shop, "castle");
  const price = quotes.priceOf(shop.config.currency, shop.config.locale);
  return (
    <fieldset className="till-castles">
      <legend>{name}</legend>
      {options.map((option) => (
        <label key={option.key} className="key castle-key">
          <input type="radio" name="till-castle" className="aloud" checked={shop.answers.castle === option.key} onChange={() => shop.answer("castle", option.key)} />
          <img src={option.picture} alt="" width={240} height={180} />
          <span className="castle-name">{option.name}</span>
          <span className="castle-price">{price(math.from(option.price))}</span>
          <span className="lamp" aria-hidden="true" />
        </label>
      ))}
    </fieldset>
  );
}

function Hours() {
  const id = useId();
  const shop = useShop();
  const { min, max, name, help, unit } = question(shop, "hours");
  const hours = Number(shop.answers.hours);
  const marks = Array.from({ length: max - min + 1 }, (_, index) => min + index);
  return (
    <div className="till-control">
      <div className="till-head">
        <label htmlFor={id}>{name}</label>
        <NumberWindow name="hours" />
      </div>
      <Fader id={id} value={hours} min={min} max={max} text={`${hours} ${unit}`} describedBy={`${id}-help`} onChange={(value) => shop.answer("hours", value)} />
      <div className="fader-marks" aria-hidden="true" dir="ltr">
        {marks.map((mark) => (
          <span key={mark} data-lit={mark <= hours || undefined}>
            {mark}
          </span>
        ))}
      </div>
      <p id={`${id}-help`} className="till-help">
        {help}
      </p>
    </div>
  );
}

/** The number itself, for those who would rather type it. */
function NumberWindow({ name: key }: { name: string }) {
  const shop = useShop();
  const about = question(shop, key);
  return (
    <AmountField
      bare
      whole
      className="lit-number"
      label={t("{name}, as a number", { name: about.name })}
      value={Number(shop.answers[key])}
      min={about.min}
      max={about.max}
      onChange={(value) => shop.answer(key, value)}
    />
  );
}

function Children() {
  const shop = useShop();
  const about = question(shop, "children");
  const count = Number(shop.answers.children);
  const move = (by: number) => shop.answer("children", quotes.settle(about, count + by));
  return (
    <div className="till-control">
      <fieldset className="till-steps">
        <legend>{about.name}</legend>
        <button type="button" className="key round-key" aria-label={t("{name}: one less", { name: about.name })} disabled={count <= about.min} onClick={() => move(-1)}>
          <Minus size={24} strokeWidth={2.5} aria-hidden="true" />
        </button>
        <NumberWindow name="children" />
        <button type="button" className="key round-key" aria-label={t("{name}: one more", { name: about.name })} disabled={count >= about.max} onClick={() => move(1)}>
          <Plus size={24} strokeWidth={2.5} aria-hidden="true" />
        </button>
      </fieldset>
      <p className="till-help">{about.help}</p>
    </div>
  );
}

function Extras() {
  const shop = useShop();
  return (
    <div className="till-extras">
      {["popcorn", "generator", "weekend"].map((key) => {
        const on = shop.answers[key] === true;
        return (
          <button key={key} type="button" role="switch" aria-checked={on} className="key extra-key" onClick={() => shop.answer(key, !on)}>
            <span className="lamp" aria-hidden="true" />
            {question(shop, key).name}
          </button>
        );
      })}
    </div>
  );
}

/** What is printed so far. Every possible line is there; those that do not count are folded away. */
function Receipt() {
  const { config, written } = useShop();
  const lines = [...config.questions.filter((one) => one.key !== "weekend").map((one) => ({ key: one.key, name: one.name })), ...config.own.map((one) => ({ key: `own-${one.key}`, name: one.name }))];
  const amountOf = (key: string) => written.quote.lines.find((line) => (line.from === "own" ? `own-${line.key}` : line.key) === key)?.amount ?? 0n;
  const largest = lines.reduce((most, { key }) => (amountOf(key) > most ? amountOf(key) : most), 1n);
  return (
    <section className="paper" aria-label={t("Receipt")} data-user-content="">
      <div className="paper-sheet">
        <p className="paper-shop" translate="no">
          Bounce & Sons
        </p>
        <p className="paper-note">{t("An invented business. The arithmetic is real.")}</p>
        <ul>
          {lines.map(({ key, name }) => {
            const row = written.items.find((item) => item.key === key);
            // The more a line costs, the heavier it is printed.
            const weight = 360 + Math.round((340 * Number(amountOf(key))) / Number(largest));
            return (
              <li key={key} className="paper-line" data-off={!row || undefined} aria-hidden={!row || undefined} style={{ "--heavy": weight } as CSSProperties}>
                <div>
                  <span>{/^(castle|hours|children)$/.test(key) ? (row?.detail ?? name) : name}</span>
                  <span key={row?.amount} className="paper-amount">
                    {row?.amount}
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

/** The cash drawer stands open: the price list lies in it, and every price is a field. */
function Drawer() {
  const shop = useShop();
  const { config, setDraft } = shop;
  const sign = signOf(config.currency, config.locale);
  const priceOf = (key: string) => question(shop, key).rate;
  const setRate = (key: string, rate: number) => setDraft((before) => ({ ...before, questions: before.questions.map((one) => (one.key === key ? { ...one, rate } : one)) }));
  const setOwn = (key: string, rate: number) => setDraft((before) => ({ ...before, own: before.own.map((one) => (one.key === key ? { ...one, rate } : one)) }));
  const setOption = (key: string, price: number) =>
    setDraft((before) => ({ ...before, questions: before.questions.map((one) => (one.key === "castle" ? { ...one, options: one.options.map((option) => (option.key === key ? { ...option, price } : option)) } : one)) }));
  const own = (key: string) => config.own.find((line) => line.key === key)?.rate ?? 0;
  return (
    <fieldset className="drawer enamel" data-user-content="">
      <legend>{t("The price list. Change a price and the till recounts.")}</legend>
      <div className="drawer-boxes">
        {question(shop, "castle").options.map((option) => (
          <AmountField key={option.key} label={option.name} value={option.price} min={0} max={9999} step={5} {...sign} onChange={(price) => setOption(option.key, price)} />
        ))}
        <AmountField label={t("Extra hour")} value={priceOf("hours")} min={0} max={9999} {...sign} onChange={(rate) => setRate("hours", rate)} />
        <AmountField label={t("Helper")} value={own("helpers")} min={0} max={9999} {...sign} onChange={(rate) => setOwn("helpers", rate)} />
        <AmountField label={t("Popcorn per child")} value={priceOf("popcorn")} min={0} max={9999} step={0.1} {...sign} onChange={(rate) => setRate("popcorn", rate)} />
        <AmountField label={question(shop, "generator").name} value={priceOf("generator")} min={0} max={9999} step={5} {...sign} onChange={(rate) => setRate("generator", rate)} />
        <AmountField label={t("On a weekend")} value={own("surcharge")} min={0} max={100} after="%" onChange={(rate) => setOwn("surcharge", rate)} />
      </div>
    </fieldset>
  );
}

/** The words beside the paper come from the page. */
export function Till({ children }: { children: ReactNode }) {
  useLocale();
  const { draft, config, answers, written, touched, reopen } = useShop();
  const words = wordsOf();
  const lost = written.quote.faults.length > 0;
  const summary = () => {
    const { items, sums, total } = quotes.write(config, answers, today(), words);
    return [config.title, ...[...items, ...sums].map((row) => `${row.name}: ${[row.detail, row.amount].filter(Boolean).join(", ")}`), `${words.total}: ${total}`].join("\n");
  };
  return (
    <div className="till">
      {children}
      <Receipt />
      <div className="till-body enamel" data-user-content="">
        <div className="till-slot" aria-hidden="true" />
        <div className="till-side">
          <Display label={lost ? t("No price for these answers") : words.total} total={lost ? "?" : written.total} />
          <a className="key" data-tone="action" data-size="large" href="/editor/" onClick={() => handOver({ ...draft, questions: draft.questions.map((one) => ({ ...one, start: answers[one.key] ?? one.start })) })}>
            {t("Open this in the editor")}
          </a>
          <div className="till-small">
            <button type="button" className="key" data-size="small" onClick={() => void copy(summary(), t("Copied the receipt"))}>
              <Copy size={17} aria-hidden="true" />
              {t("Copy receipt")}
            </button>
            <button type="button" className="key" data-size="small" disabled={!touched} title={touched ? undefined : t("Nothing has changed yet")} onClick={reopen}>
              <RotateCcw size={17} aria-hidden="true" />
              {t("Start again")}
            </button>
          </div>
        </div>
        <Castles />
        <Hours />
        <Children />
        <Extras />
      </div>
      <Drawer />
    </div>
  );
}
