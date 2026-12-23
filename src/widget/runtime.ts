// The calculator itself, as visitors use it. It draws into a shadow root, so
// the page around it and the calculator cannot break each other's styles.
//
// The editor, the home page and every exported file run this very function:
// the export writes down its source. Nothing in it may refer to anything
// outside of it, and types are the only imports.
import type { Answers, Config, Question } from "../engine/config";
import type { FormulaKit } from "../engine/formula";
import type { MathKit } from "../engine/number";
import type { QuoteKit, Row, Written } from "../engine/quote";
import type { Words } from "./words";

export type Settings = {
  config: Config;
  words: Words;
  css: string;
  /** Language and direction of the fixed texts. */
  language: string;
  rtl: boolean;
  /** The calculator is the whole page. */
  alone?: boolean;
  /** Leaves places for the editor to write in. */
  editing?: boolean;
  answers?: Answers;
  onAnswers?: (answers: Answers) => void;
};
export type Widget = {
  root: ShadowRoot;
  /** Shows a changed calculator. What the visitor has answered stays. */
  update: (next: Partial<Settings>) => void;
  answer: (answers: Answers) => void;
  answers: () => Answers;
  /** Looks at the page around it again. */
  adapt: () => void;
  destroy: () => void;
};
type View = { key: string; kind: Question["kind"]; section: HTMLElement; warn: (note: string) => void; paint: (question: Question) => void; show: (question: Question) => void };
/** A question on the page, and the note below its field about an answer that was not taken as it was typed. */
type Current = { question: Question; warn: (note: string) => void; warned: () => boolean };
type Attributes = Record<string, string | number | boolean | undefined | ((event: Event) => void)>;

export function createWidget(math: MathKit, formula: FormulaKit, quotes: QuoteKit) {
  const fill = (text: string, values: Record<string, string>) => text.replace(/\{(\w+)\}/g, (gap, name: string) => values[name] ?? gap);
  const el = <K extends keyof HTMLElementTagNameMap>(tag: K, attributes: Attributes = {}, ...children: (Node | string)[]): HTMLElementTagNameMap[K] => {
    const node = document.createElement(tag);
    for (const [name, value] of Object.entries(attributes)) {
      if (typeof value === "function") node.addEventListener(name, value);
      else if (value === true) node.setAttribute(name, "");
      else if (value !== undefined && value !== false) node.setAttribute(name, String(value));
    }
    node.append(...children);
    return node;
  };
  /** Changes a text only when it is different, so that nothing flickers or loses its caret. */
  const say = (node: Element, text: string) => {
    if (node.textContent !== text) node.textContent = text;
  };
  const sign = (path: string) => {
    const holder = el("span", { class: "sign", "aria-hidden": "true" });
    holder.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`;
    return holder;
  };

  // Colours of the page around the calculator.
  type Colour = [number, number, number, number];
  const parseColour = (text: string): Colour => {
    const plain = /^rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?\)$/.exec(text);
    if (plain) return [Number(plain[1]), Number(plain[2]), Number(plain[3]), plain[4] === undefined ? 1 : Number(plain[4])];
    const canvas = document.createElement("canvas");
    canvas.width = 1;
    canvas.height = 1;
    const paint = canvas.getContext("2d");
    if (!paint) return [0, 0, 0, 0];
    paint.fillStyle = text;
    paint.fillRect(0, 0, 1, 1);
    const [red, green, blue, alpha] = paint.getImageData(0, 0, 1, 1).data;
    return [red, green, blue, alpha / 255];
  };
  const light = ([red, green, blue]: Colour): number => {
    const [r, g, b] = [red, green, blue].map((part) => (part <= 10.31475 ? part / 3294.6 : ((part / 255 + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contrast = (one: Colour, other: Colour): number => {
    const [high, low] = [light(one), light(other)].sort((a, b) => b - a);
    return (high + 0.05) / (low + 0.05);
  };
  const css = ([red, green, blue]: Colour) => `rgb(${Math.round(red)} ${Math.round(green)} ${Math.round(blue)})`;
  const white: Colour = [255, 255, 255, 1];
  const black: Colour = [20, 18, 30, 1];
  /** What can be read best on a colour. */
  const inkOn = (fill: Colour): Colour => (contrast(white, fill) >= 4.5 || contrast(white, fill) > contrast(black, fill) ? white : black);
  /** The colour, or the nearest one towards `ink` that will do. If there is none, black or white. */
  const towards = (colour: Colour, ink: Colour, ground: Colour, fits: (mixed: Colour) => boolean): Colour => {
    for (let part = 0; part <= 1; part += 0.1) {
      const mixed = colour.map((value, index) => Math.round(value + (ink[index] - value) * part)) as Colour;
      if (fits(mixed)) return mixed;
    }
    return inkOn(ground);
  };

  return (host: HTMLElement, first: Settings): Widget => {
    let settings = first;
    let { config, words } = first;
    let answers: Answers = { ...quotes.begin(config), ...first.answers };
    let kept: { name: string; answers: Answers }[] = [];
    let written: Written;
    let views: View[] = [];
    let telling: ReturnType<typeof setTimeout> | undefined;
    let looking: ReturnType<typeof setTimeout> | undefined;
    let opened = false;
    /** Why a typed answer was not taken as it is. It is said once, before the total. */
    let aside = "";
    const stops: (() => void)[] = [];

    const root = host.shadowRoot ?? host.attachShadow({ mode: "open" });
    root.replaceChildren();
    const style = el("style");
    const calc = el("div", { class: "calc", part: "calculator" });
    const feeler = el("span", { class: "feeler" });
    root.append(style, feeler, calc);

    const day = () => {
      const now = new Date();
      return Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86_400_000;
    };
    /** A text that the editor may put its own field in place of. */
    const text = (name: string) => (settings.editing ? el("slot", { name }) : el("span"));
    const placed = (name: string) => (settings.editing ? [el("slot", { name })] : []);

    // The fixed parts.
    const title = el(first.alone ? "h1" : "h2", { class: "title", dir: "auto" });
    const intro = el("p", { class: "intro", dir: "auto" });
    const foot = el("p", { class: "foot", dir: "auto" });
    const dated = el("p", { class: "dated" });
    const [titleText, introText, footText] = ["title", "intro", "footer"].map(text);
    title.append(titleText);
    intro.append(introText);
    foot.append(footText);
    const list = el("div", { class: "questions" });
    const lines = el("dl", { class: "lines" });
    const sums = el("dl", { class: "sums" });
    const totalName = el("span", { class: "total-name" });
    const total = el("strong", { class: "total-sum" });
    const spoken = el("p", { class: "spoken", "aria-live": "polite" });
    const trouble = el("p", { class: "trouble", role: "status" });
    const after = el("dl", { class: "sums after" });
    const act = (name: string, path: string, run: () => void) => {
      const label = el("span");
      return { node: el("button", { type: "button", class: `act ${name}`, click: run }, sign(path), label), label };
    };
    const ask = el("div", { class: "ask" });
    const keep = act("keep", "M12 5v14M5 12h14", () => keepOne());
    const copy = act("copy", "M9 9h10v10H9zM5 15V5h10", () => void copyAll());
    const print = act("print", "M7 9V4h10v5M7 17H4V9h16v8h-3M8 14h8v6H8z", () => printAll());
    const reset = act("reset", "M4 12a8 8 0 1 0 2.3-5.6L4 8.5M4 4v4.5h4.5", () => choose(quotes.begin(config)));
    const actions = el("div", { class: "actions" }, keep.node, copy.node, print.node, reset.node);
    const full = el("p", { class: "ask-note", role: "status", hidden: true });
    const manual = el("textarea", { readonly: true, rows: 7, class: "manual" });
    const manualLabel = el("label", { class: "manual-label", hidden: true });
    const manualText = el("span");
    manualLabel.append(manualText, manual);
    // On narrow pages the total stays in view while the questions are answered.
    const [peekName, peekSum] = [el("span"), el("strong")];
    const peek = el("div", { class: "peek", "aria-hidden": "true", hidden: true }, el("div", {}, peekName, peekSum));
    const comparison = el("section", { class: "comparison", hidden: true });
    const totalRow = el("div", { class: "total" }, totalName, total);
    const bill = el("div", { class: "bill", part: "summary" }, lines, sums, totalRow, trouble, after, ask, actions, full, manualLabel, foot);
    calc.append(el("div", { class: "counter" }, el("div", { class: "questions-side" }, el("header", {}, title, intro, dated), list, ...placed("end")), bill), peek, comparison, spoken);

    const labelOf = (question: Question) => el(settings.editing || question.kind === "pictures" ? "div" : "label", { class: "name", id: `name-${question.key}`, dir: "auto", for: settings.editing || question.kind === "pictures" ? undefined : `field-${question.key}` });
    const change = (key: string, answer: Answers[string]) => {
      if (answers[key] === answer) return;
      answers = { ...answers, [key]: answer };
      refresh();
      settings.onAnswers?.(answers);
    };
    function choose(next: Answers): void {
      answers = quotes.fit(config, next);
      for (const view of views) view.warn("");
      refresh();
      settings.onAnswers?.(answers);
    }

    /** Builds the field of one kind of question. `current` always holds the newest settings. */
    const fields: Record<Question["kind"], (current: Current) => { node: HTMLElement; paint: () => void; show: () => void }> = {
      slider: (current) => {
        const number = numberBox(current);
        const range = el("input", {
          type: "range",
          id: `field-${current.question.key}`,
          input: () => {
            current.warn("");
            change(current.question.key, Number(range.value));
          },
        });
        const ends = [el("span"), el("span")];
        const node = el("div", { class: "field slide" }, el("div", { class: "track" }, range, el("div", { class: "ends", "aria-hidden": "true" }, ...ends)), number.node);
        return {
          node,
          paint: () => {
            const { min, max, step } = current.question;
            Object.assign(range, { min, max, step });
            const plain = new Intl.NumberFormat(config.locale);
            say(ends[0], plain.format(min));
            say(ends[1], plain.format(max));
            number.paint();
          },
          show: () => {
            const { key, min, max, unit } = current.question;
            const answer = Number(answers[key]);
            range.value = String(answer);
            range.setAttribute("aria-valuetext", `${new Intl.NumberFormat(config.locale).format(answer)} ${unit}`.trim());
            range.style.setProperty("--part", String((answer - min) / (max - min)));
            number.show();
          },
        };
      },
      stepper: (current) => {
        const number = numberBox(current);
        const move = (way: 1 | -1) => {
          const { key, step } = current.question;
          current.warn("");
          change(key, quotes.settle(current.question, Number(math.plain(math.add(math.from(Number(answers[key])), math.from(way * step)), 9))));
        };
        const button = (way: 1 | -1) => {
          let timer: ReturnType<typeof setTimeout> | undefined;
          let held = false;
          const stop = () => clearTimeout(timer);
          const again = () => {
            held = true;
            const before = answers[current.question.key];
            move(way);
            // At the end of the range there is nothing left to count.
            if (answers[current.question.key] !== before) timer = setTimeout(again, 70);
          };
          stops.push(stop);
          // Keeping it pressed keeps counting.
          return el(
            "button",
            {
              type: "button",
              class: "step",
              pointerdown: (event) => {
                held = false;
                stop();
                if (!(event as PointerEvent).button) timer = setTimeout(again, 420);
              },
              pointerup: stop,
              pointerleave: stop,
              pointercancel: stop,
              click: (event) => {
                // A long press has already been counted when it ends. The keyboard has no long press.
                if (!held || !(event as MouseEvent).detail) move(way);
                held = false;
              },
            },
            sign(way > 0 ? "M12 5v14M5 12h14" : "M5 12h14"),
          );
        };
        const [less, more] = [button(-1), button(1)];
        const node = el("div", { class: "field count" }, less, number.node, more);
        return {
          node,
          paint: () => {
            less.setAttribute("aria-label", fill(words.less, { name: current.question.name }));
            more.setAttribute("aria-label", fill(words.more, { name: current.question.name }));
            number.paint();
          },
          show: () => {
            const { key, min, max } = current.question;
            // Not "disabled", which would take the focus away from whoever just pressed it.
            less.setAttribute("aria-disabled", String(Number(answers[key]) <= min));
            more.setAttribute("aria-disabled", String(Number(answers[key]) >= max));
            number.show();
          },
        };
      },
      number: (current) => {
        const number = numberBox(current);
        return { ...number, node: el("div", { class: "field" }, number.node) };
      },
      switch: (current) => {
        const box = el("input", { type: "checkbox", role: "switch", class: "switch", id: `field-${current.question.key}`, change: () => change(current.question.key, box.checked) });
        return {
          node: el("div", { class: "field flip" }, box),
          paint: () => undefined,
          show: () => {
            box.checked = answers[current.question.key] === true;
          },
        };
      },
      list: (current) => {
        const select = el("select", { id: `field-${current.question.key}`, change: () => change(current.question.key, select.value) });
        return {
          node: el("div", { class: "field pick" }, select, sign("M6 9l6 6 6-6")),
          paint: () => {
            const { options, way, key } = current.question;
            const price = quotes.priceOf(config.currency, config.locale);
            const texts = options.map((option) => (way === "each" && option.price ? `${option.name} (${price(math.from(option.price))})` : option.name));
            const entries = [...(answers[key] === "" ? [["", words.choose]] : []), ...options.map((option, index) => [option.key, texts[index]])];
            const same = entries.length === select.options.length && entries.every(([value, label], index) => select.options[index].value === value && select.options[index].text === label);
            if (!same) select.replaceChildren(...entries.map(([value, label]) => el("option", { value }, label)));
          },
          show: () => {
            select.value = String(answers[current.question.key]);
          },
        };
      },
      pictures: (current) => {
        const node = el("div", { class: "field cards", role: "radiogroup" });
        const cards = new Map<string, { node: HTMLElement; radio: HTMLInputElement; name: HTMLElement; price: HTMLElement; frame: HTMLElement; picture?: string }>();
        return {
          node,
          paint: () => {
            const { key, options, way } = current.question;
            node.setAttribute("aria-labelledby", `name-${key}`);
            const price = quotes.priceOf(config.currency, config.locale);
            for (const [id, card] of cards) {
              if (options.some((option) => option.key === id)) continue;
              card.node.remove();
              cards.delete(id);
            }
            options.forEach((option, index) => {
              let card = cards.get(option.key);
              if (!card) {
                const radio = el("input", { type: "radio", value: option.key, change: () => change(current.question.key, option.key) });
                const [frame, name, cost] = [el("span", { class: "picture" }), el("span", { class: "card-name", dir: "auto" }), el("span", { class: "card-price" })];
                card = { radio, name, frame, price: cost, node: el("label", { class: "card" }, radio, frame, name, cost) };
                cards.set(option.key, card);
              }
              card.radio.name = `answer-${key}`;
              say(card.name, option.name);
              say(card.price, way === "each" ? (option.price ? price(math.from(option.price)) : words.included) : "");
              if (card.picture !== option.picture) {
                card.picture = option.picture;
                card.frame.replaceChildren(...(option.picture ? [el("img", { src: option.picture, alt: "", decoding: "async" })] : []));
              }
              card.frame.hidden = !options.some((one) => one.picture);
              if (node.children[index] !== card.node) node.insertBefore(card.node, node.children[index] ?? null);
            });
          },
          show: () => {
            for (const [id, card] of cards) card.radio.checked = answers[current.question.key] === id;
          },
        };
      },
      date: (current) => {
        const input = el("input", {
          type: "date",
          id: `field-${current.question.key}`,
          class: "date",
          input: () => {
            // The calendar offers no day that is over, but one can be typed.
            const typed = String(quotes.settle(current.question, input.value));
            const over = typed !== "" && typed < input.min;
            current.warn(over ? words.past : "");
            change(current.question.key, over ? "" : typed);
          },
        });
        return {
          node: el("div", { class: "field" }, input),
          paint: () => {
            const now = new Date();
            input.min = [now.getFullYear(), String(now.getMonth() + 1).padStart(2, "0"), String(now.getDate()).padStart(2, "0")].join("-");
          },
          show: () => {
            const answer = String(answers[current.question.key]);
            // An unfinished date is empty: leave it alone while it is being typed. One that is over stays beside its note.
            if (input.value !== answer && (answer || !(root.activeElement === input || current.warned()))) input.value = answer;
          },
        };
      },
    };
    /** Says why a number was not taken as it was typed. */
    const limitOf = ({ min, max, step }: Question, typed: number): string => {
      const { format } = new Intl.NumberFormat(config.locale, { maximumFractionDigits: 6 });
      if (!(typed >= min && typed <= max)) return fill(words.limit, { low: format(min), high: format(max) });
      return step === 1 && Number.isInteger(min) ? words.whole : fill(words.steps, { step: format(step), low: format(min) });
    };
    /** A number that can be typed. It counts as soon as it is allowed. Afterwards it is tidied up, and a note says why. */
    function numberBox(current: Current) {
      const input = el("input", {
        type: "number",
        class: "number",
        input: () => {
          const { key, min, max } = current.question;
          const typed = input.valueAsNumber;
          if (!Number.isFinite(typed) || typed < min || typed > max || quotes.settle(current.question, typed) !== typed) return;
          current.warn("");
          change(key, typed);
        },
        change: () => {
          const { key } = current.question;
          const typed = input.valueAsNumber;
          const strange = input.validity.badInput;
          change(key, input.value.trim() ? quotes.settle(current.question, input.value) : answers[key]);
          input.value = String(answers[key]);
          current.warn(strange || (Number.isFinite(typed) && typed !== answers[key]) ? limitOf(current.question, typed) : "");
        },
      });
      const unit = el("span", { class: "unit", dir: "auto" });
      return {
        node: el("span", { class: "box" }, input, unit),
        paint: () => {
          const { key, kind, min, max, step } = current.question;
          // The number pad of a phone may have no minus.
          Object.assign(input, { min, max, step, inputMode: min < 0 ? "text" : "decimal" });
          if (kind === "slider") input.setAttribute("aria-label", fill(words.number, { name: current.question.name }));
          else input.id = `field-${key}`;
          if (settings.editing) input.setAttribute("aria-label", current.question.name);
          input.style.setProperty("--digits", String(Math.max(String(max).length, String(min).length, String(step).includes(".") ? String(max).length + String(step).split(".")[1].length + 1 : 0)));
          say(unit, current.question.unit);
          unit.hidden = !current.question.unit;
        },
        show: () => {
          const answer = Number(answers[current.question.key]);
          if (root.activeElement !== input || input.valueAsNumber !== answer) input.value = String(answer);
        },
      };
    }

    function build(question: Question): View {
      const name = labelOf(question);
      const help = el("p", { class: "help", id: `help-${question.key}`, dir: "auto" });
      const limit = el("p", { class: "limit", id: `limit-${question.key}`, hidden: true });
      const cost = el("span", { class: "cost" });
      const current: Current = {
        question,
        warned: () => !limit.hidden,
        warn: (note) => {
          if ((limit.textContent ?? "") === note) return;
          say(limit, note);
          limit.hidden = !note;
          describe();
          aside = note;
          if (note) tellSoon();
        },
      };
      const field = fields[question.kind](current);
      const section = el("section", { class: "question", part: "question" }, el("div", { class: "head" }, name, cost), field.node, limit, help);
      /** The field knows what stands below it. */
      const describe = () => {
        const input = current.question.kind === "pictures" ? field.node : field.node.querySelector("input.number, input, select");
        const notes = [...(limit.hidden ? [] : [limit.id]), ...(current.question.help ? [help.id] : [])];
        for (const one of new Set([input, field.node.querySelector(".number")])) {
          if (notes.length) one?.setAttribute("aria-describedby", notes.join(" "));
          else one?.removeAttribute("aria-describedby");
        }
      };
      const [nameText, helpText] = [text(""), text("")];
      name.append(nameText);
      help.append(helpText);
      const tools = settings.editing ? el("slot") : undefined;
      if (tools) section.append(tools);
      return {
        key: question.key,
        kind: question.kind,
        section,
        warn: current.warn,
        paint(next) {
          // A question whose name in formulas changes stays the same question.
          for (const node of [section, ...section.querySelectorAll("[id], [for]")]) {
            for (const attribute of ["id", "for"]) {
              const value = node.getAttribute(attribute);
              if (value?.endsWith(`-${this.key}`)) node.setAttribute(attribute, `${value.slice(0, -this.key.length)}${next.key}`);
            }
          }
          this.key = next.key;
          current.question = next;
          section.dataset.question = next.key;
          section.dataset.kind = next.kind;
          if (nameText instanceof HTMLSlotElement && helpText instanceof HTMLSlotElement && tools) {
            nameText.name = `name:${next.key}`;
            helpText.name = `help:${next.key}`;
            tools.name = `tools:${next.key}`;
          } else {
            say(nameText, next.name);
            say(helpText, next.help);
            help.hidden = !next.help;
          }
          field.paint();
          // Other limits, or another language.
          current.warn("");
          describe();
          if (settings.editing && next.kind !== "pictures") field.node.querySelector("input, select")?.setAttribute("aria-label", next.name);
        },
        show(next) {
          field.show();
          const chosen = quotes.chosen(config, next, answers);
          const away = settings.editing && section.hasAttribute("data-away");
          say(cost, away ? words.skipped : (written.items.find((row) => row.key === next.key)?.amount ?? ""));
          section.toggleAttribute("data-on", chosen !== undefined);
        },
      };
    }

    /** Writes rows into a list and keeps those that are already there. */
    const enter = (into: HTMLElement, rows: Row[]) => {
      const before = new Map([...into.children].map((node) => [(node as HTMLElement).dataset.line, node as HTMLElement]));
      rows.forEach((row, index) => {
        let node = before.get(row.key);
        if (!node) node = el("div", { class: "line", "data-line": row.key }, el("dt", { dir: "auto" }, el("span", { class: "line-name" }), el("span", { class: "line-detail" })), el("dd", {}));
        before.delete(row.key);
        const [name, detail, amount] = node.querySelectorAll("span, dd");
        say(name, row.name);
        say(detail, row.detail ?? "");
        say(amount, row.amount ?? "");
        if (into.children[index] !== node) into.insertBefore(node, into.children[index] ?? null);
      });
      for (const node of before.values()) node.remove();
      into.hidden = !rows.length;
    };

    const summary = (): string => quotes.tell(config, answers, day(), words);
    const canAsk = () => (config.request.way === "mail" && /^[^\s@,;?&]+@[^\s@,;?&]+\.[^\s@,;?&]+$/.test(config.request.mail)) || (config.request.way === "form" && /^https:\/\/[^\s/]+\.[^\s]+$/.test(config.request.address));

    /** The button that asks for the real quote, and the form behind it. */
    let asking = "";
    const mailNote = el("p", { class: "ask-note" });
    /** The message is written anew with every answer. A very long one is cut, and says so. */
    const paintMail = () => {
      const link = ask.querySelector("a.main");
      if (!link) return;
      const { address, whole } = quotes.mailOf(config, answers, day(), words);
      link.setAttribute("href", address);
      say(mailNote, whole ? words.mailNote : words.mailCut);
    };
    const paintAsk = () => {
      const wanted = canAsk() ? JSON.stringify([config.request, words, settings.editing]) : "";
      if (wanted === asking) return;
      asking = wanted;
      ask.replaceChildren();
      ask.hidden = !wanted;
      if (!wanted) return;
      const note = el("p", { class: "ask-note", role: "status", hidden: true });
      const hold = (event: Event) => {
        if (!settings.editing) return false;
        event.preventDefault();
        note.hidden = false;
        say(note, fill(words.held, { place: config.request.way === "mail" ? config.request.mail : config.request.address }));
        return true;
      };
      if (config.request.way === "mail") {
        ask.append(el("a", { class: "main", part: "button", href: "#", click: hold }, words.ask), mailNote, note);
        return;
      }
      const field = (name: string, label: string, type: string, needed = true) => {
        const input = type === "textarea" ? el("textarea", { name, rows: 3 }) : el("input", { name, type, required: needed, autocomplete: name === "phone" ? "tel" : name });
        return el("label", { class: "ask-field" }, el("span", {}, label), input);
      };
      const hidden = ["quote", "total", "currency", "answers"].map((name) => el("input", { type: "hidden", name }));
      const send = el(
        "form",
        {
          class: "ask-form",
          method: "post",
          action: config.request.address,
          target: "_blank",
          hidden: true,
          submit: (event) => {
            // A question that was not asked has no answer, whatever was chosen before it went away.
            const given = Object.fromEntries(written.quote.lines.filter((line) => line.from === "question").map(({ key }) => [key, answers[key]]));
            [summary(), written.total, config.currency, JSON.stringify(given)].forEach((value, index) => {
              hidden[index].value = value;
            });
            if (hold(event)) return;
            note.hidden = false;
            say(note, words.sent);
          },
        },
        field("name", words.name, "text"),
        field("email", words.email, "email"),
        ...(config.request.phone ? [field("phone", words.phone, "tel", false)] : []),
        ...(config.request.note ? [field("message", words.note, "textarea", false)] : []),
        ...hidden,
        el("button", { class: "main", type: "submit", part: "button" }, words.send),
        note,
      );
      const open = el("button", { type: "button", class: "main", part: "button", "aria-expanded": "false" }, words.ask);
      open.addEventListener("click", () => {
        send.hidden = !send.hidden;
        open.setAttribute("aria-expanded", String(!send.hidden));
        if (!send.hidden) send.querySelector("input")?.focus();
      });
      ask.append(open, send);
    };

    function keepOne(): void {
      const names = ["A", "B", "C"].filter((name) => !kept.some((one) => one.name === name));
      if (!names.length) {
        full.hidden = false;
        say(full, words.full);
        return;
      }
      // The same estimate twice tells nothing, and a double click is one click.
      const same = (one: Answers) => config.questions.every(({ key }) => one[key] === answers[key]);
      if (!kept.some((one) => same(one.answers))) kept = [...kept, { name: names[0], answers }].sort((a, b) => a.name.localeCompare(b.name));
      paintKept();
      // Its head and the first rows: the whole table may be taller than the place it scrolls in.
      comparison.firstElementChild?.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    }
    function paintKept(): void {
      kept = config.compare ? kept.map((one) => ({ ...one, answers: quotes.fit(config, one.answers) })) : [];
      keep.node.hidden = !config.compare;
      keep.node.setAttribute("aria-disabled", String(kept.length > 2));
      if (kept.length < 3) full.hidden = true;
      comparison.hidden = !kept.length;
      if (!kept.length) {
        comparison.replaceChildren();
        return;
      }
      const all = kept.map((one) => ({ ...one, ...quotes.write(config, one.answers, day(), words) }));
      const keys = [...config.questions.map((question) => ({ key: question.key, name: question.name })), ...config.own.map((line) => ({ key: `own-${line.key}`, name: line.name }))].filter(({ key }) => all.some((one) => one.items.some((row) => row.key === key)));
      const body = keys.map(({ key, name }) => {
        const cells = all.map((one) => {
          const row = one.items.find((entry) => entry.key === key);
          return row ? (row.detail ? row.detail : (row.amount ?? words.included)) : words.without;
        });
        const differs = new Set(cells).size > 1;
        return el("tr", { "data-differs": differs }, el("th", { scope: "row", dir: "auto" }, name), ...cells.map((cell) => el("td", { dir: "auto" }, cell)));
      });
      // An estimate without a price is not a cheap one.
      const priced = all.filter((one) => !one.quote.faults.length).map((one) => one.quote.total);
      const lowest = priced.length > 1 ? priced.reduce((low, one) => (one < low ? one : low)) : undefined;
      comparison.replaceChildren(
        el("h3", { class: "comparison-title" }, words.compared),
        el(
          "div",
          { class: "table", role: "group", "aria-label": words.compared, tabindex: 0 },
          el(
            "table",
            { "data-count": kept.length },
            el(
              "thead",
              {},
              el(
                "tr",
                {},
                el("td", {}),
                ...all.map((one) =>
                  el(
                    "th",
                    { scope: "col" },
                    el("span", { class: "kept-name" }, fill(words.option, { name: one.name })),
                    el("strong", { class: "kept-total", "data-lowest": !one.quote.faults.length && one.quote.total === lowest }, one.total),
                  ),
                ),
              ),
            ),
            el("tbody", {}, ...body),
            el(
              "tfoot",
              {},
              el(
                "tr",
                {},
                el("td", {}),
                ...all.map((one) =>
                  el(
                    "td",
                    {},
                    el("button", { type: "button", class: "act", "aria-label": `${words.use}: ${fill(words.option, { name: one.name })}`, click: () => choose(one.answers) }, words.use),
                    el(
                      "button",
                      {
                        type: "button",
                        class: "act",
                        "aria-label": `${words.remove}: ${fill(words.option, { name: one.name })}`,
                        click: () => {
                          kept = kept.filter((entry) => entry.name !== one.name);
                          paintKept();
                          keep.node.focus();
                        },
                      },
                      words.remove,
                    ),
                  ),
                ),
              ),
            ),
          ),
        ),
      );
    }

    async function copyAll(): Promise<void> {
      const estimate = summary();
      try {
        await navigator.clipboard.writeText(estimate);
        say(copy.label, words.copied);
        setTimeout(() => say(copy.label, words.copy), 2400);
      } catch {
        // Not every frame may use the clipboard. Then the text can be copied by hand.
        manualLabel.hidden = false;
        manual.value = estimate;
        manual.focus();
        manual.select();
      }
    }
    /** An estimate on paper says when it was made. */
    const date = () => new Intl.DateTimeFormat(config.locale, { dateStyle: "long" }).format(new Date());
    const stamp = () => say(dated, date());
    window.addEventListener("beforeprint", stamp);
    stops.push(() => window.removeEventListener("beforeprint", stamp));
    /** Alone, the page prints itself. Inside another page, only the quote is printed. */
    function printAll(): void {
      if (settings.alone) {
        window.print();
        return;
      }
      const { quote, items, sums: between, after: last, total: sum } = written;
      const row = ({ name, detail, amount }: Row, big = false) => el("tr", big ? { class: "big" } : {}, el("td", {}, name, el("small", {}, detail ?? "")), el("td", {}, amount ?? ""));
      const frame = el("iframe", { style: "position:fixed;width:0;height:0;border:0;inset:auto 0 0 auto", "aria-hidden": "true", tabindex: -1, title: words.print });
      document.body.append(frame);
      const paper = frame.contentDocument;
      if (!paper || !frame.contentWindow) return;
      paper.documentElement.lang = settings.language;
      paper.documentElement.dir = settings.rtl ? "rtl" : "ltr";
      paper.title = config.title;
      paper.head.append(el("style", {}, "body{font:12pt/1.45 system-ui,sans-serif;margin:1.5cm;color:#000}h1{font-size:20pt;line-height:1.2;margin:0 0 4pt}table{width:100%;border-collapse:collapse;margin:18pt 0}td{padding:6pt 0;border-top:1px solid #bbb;vertical-align:baseline}td:last-child{text-align:end;white-space:nowrap;font-variant-numeric:tabular-nums}small{display:block;color:#555}.big td{font-size:16pt;font-weight:700;border-top:2px solid #000}"));
      paper.body.append(
        el("h1", {}, config.title),
        el("p", {}, date()),
        el("table", {}, el("tbody", {}, ...items.map((one) => row(one)), ...between.map((one) => row(one)), row({ key: "", name: words.total, amount: sum }, true), ...last.map((one) => row(one)))),
        ...[quote.faults.length ? words.fault : "", config.footer].filter(Boolean).map((text) => el("p", {}, text)),
      );
      frame.contentWindow.addEventListener("afterprint", () => setTimeout(() => frame.remove(), 200));
      frame.contentWindow.focus();
      frame.contentWindow.print();
      setTimeout(() => frame.remove(), 120_000);
    }

    /** Says the total aloud once nothing has changed for a moment. */
    function tellSoon(): void {
      clearTimeout(telling);
      telling = setTimeout(() => {
        say(spoken, [aside, quotes.join(words.total, written.quote.faults.length ? words.fault : written.total)].filter(Boolean).join(" "));
        aside = "";
      }, 700);
    }
    /** Works everything out again for the present answers. */
    function refresh(): void {
      written = quotes.write(config, answers, day(), words);
      const { quote, total: sum } = written;
      const asked = new Set(quote.lines.filter((line) => line.from === "question").map((line) => line.key));
      config.questions.forEach((question, index) => {
        const view = views[index];
        view.section.toggleAttribute("data-away", !asked.has(question.key));
        if (!settings.editing) view.section.hidden = !asked.has(question.key);
        view.show(question);
      });
      enter(lines, written.items);
      enter(sums, written.sums);
      enter(after, written.after);
      const lost = quote.faults.length > 0;
      for (const node of [total, peekSum]) say(node, sum);
      total.style.setProperty("--signs", String(sum.length));
      trouble.hidden = !lost;
      say(trouble, lost ? words.fault : "");
      paintMail();
      // The first total stands there to be read. From then on, a new one is also said aloud.
      if (opened) tellSoon();
      opened = true;
      manualLabel.hidden = true;
    }

    /** Takes over what the page around it looks like. */
    function adapt(): void {
      const { accent } = config;
      const page = config.style === "page";
      const own = getComputedStyle(calc);
      const ink = parseColour(own.color);
      let ground = parseColour(own.backgroundColor);
      let colour: Colour = [42, 35, 80, 1];
      if (page || accent === "page") {
        // A link of this page, on the colour that an empty page has. At night that may be a dark one.
        const link = el("a", { href: "#", style: "position:absolute;visibility:hidden;background:Canvas" }, "x");
        (host.parentElement ?? document.body).append(link);
        const { color, backgroundColor } = getComputedStyle(link);
        colour = parseColour(color);
        if (page) ground = parseColour(backgroundColor);
        link.remove();
      }
      for (let node: Element | null = page ? host : null; node; node = node.parentElement ?? (node.getRootNode() as ShadowRoot).host ?? null) {
        const found = parseColour(getComputedStyle(node).backgroundColor);
        if (found[3] < 0.5) continue;
        ground = found;
        break;
      }
      const wanted = getComputedStyle(host).getPropertyValue("--calc-accent").trim();
      if (wanted && CSS.supports("color", wanted)) colour = parseColour(wanted);
      else if (accent !== "page") colour = parseColour(`rgb(${[1, 3, 5].map((at) => Number.parseInt(accent.slice(at, at + 2), 16)).join(", ")})`);
      // A button has to stand out from the page, and its words from the button.
      const fillColour = towards(colour, ink, ground, (mixed) => contrast(mixed, ground) >= 3 && contrast(inkOn(mixed), mixed) >= 4.5);
      calc.style.setProperty("--accent", css(fillColour));
      calc.style.setProperty("--on-accent", css(inkOn(fillColour)));
      calc.style.setProperty("--accent-text", css(towards(colour, ink, ground, (mixed) => contrast(mixed, ground) >= 4.5)));
      calc.style.setProperty("--ground", css(ground));
      calc.style.colorScheme = light(ink) > light(ground) ? "dark" : "light";
    }

    function update(next: Partial<Settings>): void {
      settings = { ...settings, ...next };
      ({ words, config } = settings);
      say(style, settings.css);
      calc.lang = settings.language;
      calc.dir = settings.rtl ? "rtl" : "ltr";
      calc.dataset.style = config.style;
      calc.toggleAttribute("data-alone", settings.alone === true);
      calc.toggleAttribute("data-editing", settings.editing === true);

      // Questions keep their answers and their fields, also when they get another name or place.
      const left = [...views];
      const take = (fits: (view: View, index: number) => boolean): View | undefined => {
        const at = left.findIndex(fits);
        return at < 0 ? undefined : left.splice(at, 1)[0];
      };
      const same = config.questions.map((question) => take((view) => view.key === question.key && view.kind === question.kind));
      const before = { ...answers };
      const now: Answers = {};
      const spare = new Map(left.map((view) => [views.indexOf(view), view]));
      views = config.questions.map((question, index) => {
        let view = same[index];
        const renamed = spare.get(index);
        if (!view && renamed?.kind === question.kind && !config.questions.some((one) => one.key === renamed.key)) {
          view = renamed;
          before[question.key] = before[renamed.key];
          spare.delete(index);
        }
        now[question.key] = quotes.settle(question, before[question.key] ?? question.start);
        return view ?? build(question);
      });
      const moved = JSON.stringify(now) !== JSON.stringify(answers);
      answers = now;
      for (const view of spare.values()) view.section.remove();
      views.forEach((view, index) => {
        view.paint(config.questions[index]);
        if (list.children[index] !== view.section) list.insertBefore(view.section, list.children[index] ?? null);
      });

      if (!settings.editing) {
        say(titleText, config.title);
        say(introText, config.intro);
        say(footText, config.footer);
        intro.hidden = !config.intro;
        foot.hidden = !config.footer;
      }
      say(totalName, words.total);
      say(peekName, words.total);
      say(keep.label, words.keep);
      say(copy.label, words.copy);
      say(print.label, words.print);
      say(reset.label, words.reset);
      say(manualText, words.manual);
      paintAsk();
      refresh();
      paintKept();
      adapt();
      if (moved) settings.onAnswers?.(answers);
    }

    // Pages change their colours too, at sunset or at the press of a button, and some of them slowly.
    const look = () => {
      clearTimeout(looking);
      looking = setTimeout(adapt, 60);
    };
    // The feeler wears the text colour of the page and takes a moment to change it.
    // So it hears of a change in any part of the page that the calculator stands in.
    const faded = ({ target }: Event) => {
      if (target === feeler || (target instanceof Node && target.contains(host))) look();
    };
    feeler.addEventListener("transitionend", faded);
    document.addEventListener("transitionend", faded);
    const watcher = new MutationObserver(look);
    for (const node of [document.documentElement, document.body]) watcher.observe(node, { attributes: true });
    const dark = matchMedia("(prefers-color-scheme: dark)");
    dark.addEventListener("change", look);
    stops.push(
      () => watcher.disconnect(),
      () => dark.removeEventListener("change", look),
      () => document.removeEventListener("transitionend", faded),
      () => clearTimeout(looking),
      () => clearTimeout(telling),
    );

    let [questionsSeen, totalSeen] = [false, false];
    const glance = new IntersectionObserver(
      (entries) => {
        for (const { target, isIntersecting } of entries) {
          if (target === list) questionsSeen = isIntersecting;
          else totalSeen = isIntersecting;
        }
        // A frame as tall as the calculator has no edge of the window to stay at.
        const fits = window.parent !== window && document.documentElement.scrollHeight <= innerHeight;
        peek.hidden = totalSeen || !questionsSeen || fits;
      },
      { rootMargin: "0px 0px -72px 0px" },
    );
    glance.observe(list);
    glance.observe(totalRow);
    // A bill that is taller than the window comes to rest at its lower end, where its buttons are.
    const measure = new ResizeObserver(() => calc.style.setProperty("--tall", `${bill.offsetHeight}px`));
    measure.observe(bill);
    stops.push(
      () => glance.disconnect(),
      () => measure.disconnect(),
    );

    update({});
    return {
      root,
      update,
      answer: choose,
      answers: () => answers,
      adapt,
      destroy: () => {
        for (const stop of stops) stop();
        root.replaceChildren();
      },
    };
  };
}
