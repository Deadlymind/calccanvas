"use client";
import { type RefObject, useEffect, useMemo, useRef, useState } from "react";
import { kinds } from "@/engine/config";
import { isAddress, isMail } from "@/engine/project";
import { t } from "@/i18n";
import { KindIcon } from "@/ui/KindIcon";
import { closePopup, Popup } from "@/ui/Popup";
import { Calculator } from "@/widget/Calculator";
import { useDesk } from "./desk";
import { Editable } from "./Editable";
import { KindList } from "./KindList";
import { kindHint, kindTitle } from "./kinds";
import { QuestionParts } from "./QuestionParts";
import { setDraft } from "./work";
import "./canvas.css";

/** Rules inside the calculator that only the editor needs. The tools lie in the padding, never on words. */
const editing = `
.question { position: relative; padding-block: var(--room); }
.question[data-away] > :not(slot) { opacity: .7; }
header { padding-block-end: var(--room); }
.peek { display: none; }
`;
/** Visitors see the total at the bottom of the screen, which here is the edge of the till. */
const visiting = ".peek { inset-block-end: var(--dock, 0px); }";

/** The question an event happened in, looked up through the walls of the calculator. */
const sectionOf = (event: Event): HTMLElement | undefined => event.composedPath().find((node): node is HTMLElement => node instanceof HTMLElement && node.dataset.question !== undefined);

type Props = {
  /** As visitors see it, without any tools. */
  preview: boolean;
  /** The question that has just been added and waits for its name. */
  fresh: RefObject<string | null>;
  openPanel: () => void;
};
/** The calculator itself, with every text open for writing and a frame around the chosen question. */
export function Canvas({ preview, fresh, openPanel }: Props) {
  const { work, config, answers, setAnswers, select, selected, add, change, ground, small } = useDesk();
  const host = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState(0);
  const [noting, setNoting] = useState<string | null>(null);
  // Questions without a note leave no gap for one.
  const extraCss = useMemo(
    () => editing + config.questions.flatMap((question, index) => (question.help || work.ids[index] === noting ? [] : [`[data-question="${question.key}"] .help { display: none; }`])).join(""),
    [config.questions, work.ids, noting],
  );
  const { way, mail, address } = config.request;
  const asks = (way === "mail" && isMail(mail)) || (way === "form" && isAddress(address));
  const asked = useRef(asks);
  useEffect(() => {
    // The button for requests is often further down than the counter reaches. Whoever switches it on wants to see it.
    if (asks && !asked.current && !small) host.current?.querySelector(".canvas")?.shadowRoot?.querySelector(".ask")?.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    asked.current = asks;
  }, [asks, small]);
  const page = ground ?? "theme";
  if (preview) return <Calculator key="visitor" config={config} answers={answers} onAnswers={setAnswers} extraCss={visiting} place={page} />;
  const pick = (event: { nativeEvent: Event; target: EventTarget }) => {
    // Nothing may move while a plus between two questions is being pressed.
    if (event.target instanceof Element && event.target.closest(".tools")) return;
    const section = sectionOf(event.nativeEvent);
    const id = section && work.ids[config.questions.findIndex((question) => question.key === section.dataset.question)];
    if (id && id !== selected) select(id);
  };
  const write = (part: "title" | "intro" | "footer") => (text: string) => change((now) => setDraft(now, { [part]: text }), part);
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: touching a question chooses it, and so does reaching its fields with the keyboard
    <div ref={host} onPointerDown={pick} onFocus={pick}>
      <Calculator key="editor" config={config} answers={answers} onAnswers={setAnswers} editing extraCss={extraCss} place={page} className="canvas">
        <Editable slot="title" label={t("Title")} value={config.title} placeholder={t("What is it called?")} onChange={write("title")} />
        <Editable slot="intro" label={t("Introduction")} value={config.intro} multiline placeholder={t("Write a sentence of welcome")} onChange={write("intro")} />
        {config.questions.map((question, index) => (
          <QuestionParts key={work.ids[index]} id={work.ids[index]} question={question} index={index} fresh={fresh} noting={noting === work.ids[index]} onNote={setNoting} onAdd={setPlace} openPanel={openPanel} host={host} />
        ))}
        <div slot="end" className="add-row">
          <p>{t("Add a question")}</p>
          <div>
            {kinds.map((kind) => (
              <button key={kind} type="button" className="add-kind" title={kindHint(kind)} onClick={() => add(kind)}>
                <KindIcon kind={kind} />
                {kindTitle(kind)}
              </button>
            ))}
          </div>
        </div>
        <Editable slot="footer" label={t("Fine print")} value={config.footer} multiline placeholder={t("Add fine print")} onChange={write("footer")} />
      </Calculator>
      <Popup id="add-question" className="kind-popup" label={t("Add a question")} focusFirst>
        <KindList
          onPick={(kind) => {
            closePopup("add-question");
            add(kind, place);
          }}
        />
      </Popup>
    </div>
  );
}
