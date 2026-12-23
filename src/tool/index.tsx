"use client";
import { t } from "@/i18n";
import { useLocale } from "@/use-locale";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Plus,
  ArrowUp,
  ArrowDown,
  Trash2,
  Download,
  Code2,
  Check,
  Copy,
  Save,
  FolderOpen,
  SlidersHorizontal,
  Settings2,
  Palette,
  Undo2,
  Redo2,
} from "lucide-react";
import {
  templates,
  defaultText,
  example,
  materialize,
  newItem,
  widget,
  embed,
  moneyCodes,
  locales,
  check,
  type Draft,
  type DraftItem,
} from "./model";
import { download } from "./files";
import "./tool.css";

type Snapshot = { draft: Draft; preset: string; open: number; tab: string };

// The sandbox reloads when the language changes. Keep its trial values apart
// from the project's starting values, and only restore them for the same draft.
function useTrialPreview(draft: Draft, markup: string) {
  const ref = useRef<HTMLIFrameElement>(null);
  const trial = useRef<{ draft: Draft; values: number[] } | null>(null);
  useEffect(() => {
    const frame = ref.current;
    if (!frame || !markup) return;
    let port: MessagePort | undefined;
    const connect = () => {
      if (!frame.contentWindow) return;
      port?.close();
      const { port1, port2 } = new MessageChannel();
      port = port1;
      port1.onmessage = ({ data }) => {
        if (
          Array.isArray(data) &&
          data.length === draft.items.length &&
          data.every(Number.isSafeInteger)
        ) {
          trial.current = { draft, values: data };
        }
      };
      const values = trial.current?.draft === draft ? trial.current.values : undefined;
      // A sandboxed srcdoc has an opaque origin. Send only numeric selections.
      frame.contentWindow.postMessage({ trial: values }, "*", [port2]);
    };
    frame.addEventListener("load", connect);
    connect(); // The initial document may already have loaded before hydration.
    return () => {
      frame.removeEventListener("load", connect);
      port?.close();
    };
  }, [draft, markup]);
  return ref;
}

function NumberBox({
  value,
  onChange,
  label,
  max,
}: {
  value: number;
  onChange: (n: number) => void;
  label: string;
  max?: number;
}) {
  return (
    <label>
      <span translate="no">{t(label)}</span>
      <input
        className="field"
        type="number"
        step="any"
        min={0}
        max={max}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </label>
  );
}
export default function CalcCanvas() {
  const lang = useLocale();
  const [draft, set] = useState(() => example("Photography")),
    [open, choose] = useState(0),
    [tab, changeTab] = useState("Items"),
    [message, tell] = useState(""),
    [copied, copy] = useState(false),
    [manual, setManual] = useState(false),
    [past, setPast] = useState<Snapshot[]>([]),
    [future, setFuture] = useState<Snapshot[]>([]),
    [preset, setPreset] = useState("Photography");
  const file = useRef<HTMLInputElement>(null),
    modal = useRef<HTMLDialogElement>(null);
  const { config, markup, error, code } = useMemo(() => {
    const config = materialize(draft, lang);
    try {
      const markup = widget(config);
      return { config, markup, error: "", code: embed(config, markup) };
    } catch (e) {
      const error = e instanceof Error && e.constructor === Error
        ? e.message
        : "Invalid configuration.";
      return { config, markup: "", error, code: "" };
    }
  }, [draft, lang]);
  const preview = useTrialPreview(draft, markup);
  const { items } = draft;
  const current = { draft, preset, open, tab };
  function remember() {
    setPast([...past.slice(-49), current]);
    setFuture([]);
  }
  function stepBackOrForward(back: boolean) {
    const entries = back ? past : future;
    const entry = entries.at(-1);
    if (!entry) return;
    setPast(back ? past.slice(0, -1) : [...past, current]);
    setFuture(back ? [...future, current] : future.slice(0, -1));
    set(entry.draft);
    setPreset(entry.preset);
    choose(entry.open);
    changeTab(entry.tab);
    tell("");
  }
  function change(next: Partial<Draft>) {
    remember();
    setPreset("");
    set({ ...draft, ...next });
    tell("");
  }
  function replace(c: Draft, key = "") {
    remember();
    set(c);
    choose(0);
    setPreset(key);
    tell("");
    changeTab("Items");
  }
  function edit(index: number, partial: Partial<DraftItem>) {
    change({
      items: items.map((v, k) => (k === index ? { ...v, ...partial } : v)),
    });
  }
  function move(n: number, delta: number) {
    const next = [...items];
    next.splice(n + delta, 0, ...next.splice(n, 1));
    change({ items: next });
    choose(n + delta);
  }
  async function load(f?: File) {
    if (!f) return;
    if (f.size > 1_000_000) {
      tell("Choose a CalcCanvas project no larger than 1 MB.");
      return;
    }
    try {
      const c = check(JSON.parse(await f.text()));
      if (preset || confirm(t("Replace the current calculator?"))) replace(c);
    } catch (e) {
      tell(e instanceof Error && e.constructor === Error
        ? e.message
        : "Choose a valid CalcCanvas JSON project.");
    }
  }
  return (
    <div className="calccanvas stack">
      <div className="row cc-head">
        <div>
          <h1>Build a price calculator</h1>
          <p className="muted">
            Adjust your rates, check the estimate and download the widget.
          </p>
        </div>
        <button
          type="button"
          className="btn"
          disabled={!!error}
          onClick={() => {
            copy(false);
            setManual(false);
            modal.current?.showModal();
          }}
        >
          <Code2 />
          Embed
        </button>
        <button
          type="button"
          className="btn primary"
          disabled={!!error}
          onClick={() => download("estimate.html", markup)}
        >
          <Download />
          Download HTML
        </button>
      </div>
      <div className="cc-main">
        <section className="panel cc-editor" id="cc-editor" tabIndex={-1}>
          <div className="row cc-file">
            <label className="row">
              Template
              <select
                className="field"
                value={preset}
                onChange={(e) => {
                  if (preset || confirm(t("Replace your custom settings?")))
                    replace(example(e.target.value), e.target.value);
                }}
              >
                <option disabled value="">
                  Custom
                </option>
                {Object.keys(templates).map((key) => (
                  <option translate="no" key={key} value={key}>{t(key)}</option>
                ))}
              </select>
            </label>
            <button
              type="button"
              className="btn"
              disabled={!!error}
              onClick={() =>
                download(
                  "calculator.json",
                  JSON.stringify(config),
                  "application/json",
                )
              }
            >
              <Save />
              Save
            </button>
            <input
              type="file"
              hidden
              ref={file}
              accept=".json"
              onChange={(e) => {
                void load(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
            <button
              type="button"
              className="btn"
              onClick={() => file.current?.click()}
            >
              <FolderOpen />
              Open
            </button>
          </div>
          <div className="row cc-history">
            <button
              type="button"
              className="btn"
              disabled={!past.length}
              onClick={() => stepBackOrForward(true)}
            >
              <Undo2 /> Undo
            </button>
            <button
              type="button"
              className="btn"
              disabled={!future.length}
              onClick={() => stepBackOrForward(false)}
            >
              <Redo2 /> Redo
            </button>
            <a className="btn cc-jump" href="#cc-preview">Preview</a>
          </div>
          {message && <p translate="no" role="alert">{t(message)}</p>}
          <div className="cc-tabs">
            {["Items", "Rules", "Style"].map((name, i) => (
              <button
                type="button"
                key={name}
                aria-pressed={tab === name}
                onClick={() => changeTab(name)}
              >
                {
                  [
                    <SlidersHorizontal key="a" />,
                    <Settings2 key="b" />,
                    <Palette key="c" />,
                  ][i]
                }
                {name}
              </button>
            ))}
          </div>
          {tab === "Items" ? (
            <div className="cc-stack">
              {items.map((it, n) => (
                <div key={n} className="cc-item">
                  <button
                    type="button"
                    className="cc-trigger"
                    aria-expanded={open === n}
                    onClick={() => choose(open === n ? -1 : n)}
                  >
                    <span>{String(n + 1).padStart(2, "0")}</span>
                    <b translate="no" dir="auto">{config.items[n].name || t("New item")}</b>
                    <small translate="no">{t(it.kind)}</small>
                    <Plus />
                  </button>
                  {open === n && (
                    <div className="cc-body cc-stack">
                      <div className="cc-cols">
                        <label>
                          Label
                          <input
                            className="field"
                            dir="auto"
                            value={config.items[n].name}
                            onChange={(e) => edit(n, { name: e.target.value })}
                          />
                        </label>
                        <label>
                          Input type
                          <select
                            className="field"
                            value={it.kind}
                            onChange={(e) =>
                              edit(n, {
                                kind: e.target.value as DraftItem["kind"],
                                amount:
                                  e.target.value === "slider" ? it.min : 0,
                              })
                            }
                          >
                            <option value="slider">Quantity</option>
                            <option value="toggle">Checkbox</option>
                            <option value="select">Dropdown</option>
                          </select>
                        </label>
                      </div>
                      {it.kind === "select" ? (
                        <>
                          {it.choices.map((c, k) => {
                            const option = (v: Partial<typeof c>) =>
                              edit(n, {
                                choices: it.choices.map((opt, i) =>
                                  i === k ? { ...opt, ...v } : opt,
                                ),
                              });
                            return (
                              <div className="cc-opt" key={k}>
                                <label>
                                  <span translate="no">{t("Option " + (k + 1))}</span>
                                  <input
                                    className="field"
                                    dir="auto"
                                    value={config.items[n].choices[k].name}
                                    onChange={(e) =>
                                      option({ name: e.target.value })
                                    }
                                  />
                                </label>
                                <NumberBox
                                  label="Price"
                                  value={c.price}
                                  onChange={(price) => option({ price })}
                                />
                                <button
                                  type="button"
                                  className="btn"
                                  translate="no"
                                  aria-label={t("Delete option " + (k + 1))}
                                  disabled={it.choices.length === 1}
                                  onClick={() =>
                                    edit(n, {
                                      amount: it.amount > k
                                        ? it.amount - 1
                                        : Math.min(it.amount, it.choices.length - 2),
                                      choices: it.choices.filter(
                                        (_, i) => i !== k,
                                      ),
                                    })
                                  }
                                >
                                  <Trash2 />
                                </button>
                              </div>
                            );
                          })}
                          <div className="row">
                            <button
                              type="button"
                              className="btn"
                              disabled={it.choices.length >= 20}
                              onClick={() =>
                                edit(n, {
                                  choices: [
                                    ...it.choices,
                                    { name: defaultText("New option"), price: 0 },
                                  ],
                                })
                              }
                            >
                              Add choice
                            </button>
                            <label>
                              Starting option
                              <select
                                className="field"
                                value={it.amount}
                                onChange={(e) =>
                                  edit(n, { amount: +e.target.value })
                                }
                              >
                                {config.items[n].choices.map((o, k) => (
                                  <option translate="no" dir="auto" key={k} value={k}>
                                    {o.name}
                                  </option>
                                ))}
                              </select>
                            </label>
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="cc-cols">
                            <NumberBox
                              label={
                                it.kind === "toggle"
                                  ? "Extra charge"
                                  : "Unit price"
                              }
                              value={it.rate}
                              onChange={(rate) => edit(n, { rate })}
                            />
                            {it.kind === "slider" ? (
                              <>
                                <NumberBox
                                  label="Starting value"
                                  value={it.amount}
                                  onChange={(amount) => edit(n, { amount })}
                                />
                                <NumberBox
                                  label="Minimum"
                                  value={it.min}
                                  onChange={(min) =>
                                    edit(n, {
                                      min,
                                      amount: Math.max(min, it.amount),
                                    })
                                  }
                                />
                                <NumberBox
                                  label="Maximum"
                                  value={it.max}
                                  onChange={(max) =>
                                    edit(n, {
                                      max,
                                      amount: Math.min(max, it.amount),
                                    })
                                  }
                                />
                              </>
                            ) : (
                              <label className="row">
                                <input
                                  type="checkbox"
                                  checked={!!it.amount}
                                  onChange={(e) =>
                                    edit(n, {
                                      amount: Number(e.target.checked),
                                    })
                                  }
                                />
                                Included by default
                              </label>
                            )}
                          </div>
                        </>
                      )}
                      <div className="row cc-move">
                        <button
                          type="button"
                          className="btn"
                          disabled={!n}
                          aria-label="Move earlier"
                          onClick={() => move(n, -1)}
                        >
                          <ArrowUp />
                        </button>
                        <button
                          type="button"
                          className="btn"
                          disabled={n === items.length - 1}
                          aria-label="Move later"
                          onClick={() => move(n, 1)}
                        >
                          <ArrowDown />
                        </button>
                        <button
                          type="button"
                          className="btn"
                          disabled={items.length === 25}
                          onClick={() => {
                            change({ items: [...items, it] });
                            choose(items.length);
                          }}
                        >
                          <Copy />
                          Duplicate
                        </button>
                        <button
                          type="button"
                          className="btn"
                          disabled={items.length === 1}
                          aria-label="Remove item"
                          onClick={() => {
                            change({ items: items.filter((_, i) => i !== n) });
                            choose(-1);
                          }}
                        >
                          <Trash2 />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
              <button
                type="button"
                className="btn cc-add"
                disabled={items.length === 25}
                onClick={() => {
                  change({ items: [...items, newItem()] });
                  choose(items.length);
                }}
              >
                <Plus />
                Add item
              </button>
            </div>
          ) : tab === "Rules" ? (
            <div className="stack">
              <div className="cc-cols">
                <label>
                  Currency
                  <select
                    className="field"
                    value={config.currency}
                    onChange={(e) => change({ currency: e.target.value })}
                  >
                    {moneyCodes.map((m) => (
                      <option key={m} translate="no" value={m}>{m}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Number format
                  <select
                    className="field"
                    value={config.locale ?? "en-US"}
                    onChange={(e) => change({ locale: e.target.value })}
                  >
                    {locales.map((locale) => (
                      <option key={locale} translate="no" dir="ltr" value={locale}>
                        {locale} · {new Intl.NumberFormat(locale).format(12345.67)}
                      </option>
                    ))}
                  </select>
                </label>
                <NumberBox
                  label="Base fee"
                  value={config.fee}
                  onChange={(fee) => change({ fee })}
                />
                <NumberBox
                  label="Discount (%)"
                  max={100}
                  value={config.discount}
                  onChange={(discount) => change({ discount })}
                />
                <NumberBox
                  label="Discount threshold"
                  value={config.threshold}
                  onChange={(threshold) => change({ threshold })}
                />
                <NumberBox
                  label="Tax (%)"
                  max={100}
                  value={config.tax}
                  onChange={(tax) => change({ tax })}
                />
                <NumberBox
                  label="Deposit (%)"
                  max={100}
                  value={config.deposit ?? 0}
                  onChange={(deposit) => change({ deposit })}
                />
              </div>
              <p className="muted">
                The subtotal includes the base fee and all selected items. Once
                it reaches the threshold, the discount applies to the full
                subtotal. Tax is calculated after the discount. The deposit
                percentage determines how much is due up front and how much
                remains. Set a percentage to zero to turn it off.
              </p>
            </div>
          ) : (
            <div className="stack">
              <label>
                Widget title
                <input
                  className="field"
                  dir="auto"
                  value={config.title}
                  onChange={(e) => change({ title: e.target.value })}
                />
              </label>
              <label>
                Introduction
                <textarea
                  rows={2}
                  className="field"
                  dir="auto"
                  value={config.intro}
                  onChange={(e) => change({ intro: e.target.value })}
                />
              </label>
              <label>
                Fine print
                <textarea
                  rows={3}
                  className="field"
                  dir="auto"
                  value={config.footer}
                  onChange={(e) => change({ footer: e.target.value })}
                />
              </label>
              <div className="row">
                <label>
                  Accent
                  <input
                    type="color"
                    value={config.color}
                    onChange={(e) => change({ color: e.target.value })}
                  />
                </label>
                {["#904b32", "#236856", "#4d55c3", "#b03671", "#151719"].map(
                  (color) => (
                    <button
                      type="button"
                      key={color}
                      style={{ background: color }}
                      translate="no"
                      aria-label={t("Use " + color)}
                      aria-pressed={config.color.toLowerCase() === color}
                      className="cc-swatch"
                      onClick={() => change({ color })}
                    />
                  ),
                )}
              </div>
            </div>
          )}
        </section>
        <section className="cc-preview" id="cc-preview" tabIndex={-1}>
          <div className="cc-label">
            <i /> Live calculator · try the controls
            <a className="btn cc-jump" href="#cc-editor">Edit</a>
          </div>
          {error ? (
            <p className="cc-error" translate="no" role="alert">
              {t(error)}
            </p>
          ) : (
            <iframe
              sandbox="allow-scripts allow-modals"
              name="calccanvas-preview"
              ref={preview}
              translate="no"
              title={t("Live calculator")}
              srcDoc={markup}
              style={{
                height: Math.min(
                  1200,
                  495 + (config.deposit ? 55 : 0) +
                    items.reduce(
                      (sum, i) => sum + (i.kind === "toggle" ? 55 : 108),
                      0,
                    ),
                ),
              }}
            />
          )}
        </section>
      </div>
      <dialog ref={modal} aria-label="Embed calculator">
        <h2>Embed calculator</h2>
        <p>
          Paste this iframe into an HTML block on your website. It runs without
          an external script or service.
        </p>
        <textarea
          readOnly
          dir="ltr"
          className="field"
          aria-label="Embed code"
          value={code}
          rows={6}
          onFocus={(e) => e.currentTarget.select()}
        />
        {manual && (
          <p role="status" translate="no">
            {t("Copy the selected code using your device’s copy command.")}
          </p>
        )}
        <div className="row">
          <button
            type="button"
            className="btn primary"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(code);
                copy(true);
                setManual(false);
              } catch {
                setManual(true);
                modal.current?.querySelector("textarea")?.select();
              }
            }}
          >
            {copied ? <Check /> : <Copy />}
            <span translate="no">{t(copied ? "Copied" : "Copy embed code")}</span>
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => modal.current?.close()}
          >
            Close
          </button>
        </div>
      </dialog>
    </div>
  );
}
