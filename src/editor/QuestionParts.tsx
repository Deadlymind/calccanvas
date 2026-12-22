"use client";
import { ArrowDown, ArrowUp, Copy, GripVertical, type LucideIcon, Plus, SlidersHorizontal, Trash2 } from "lucide-react";
import { type PointerEvent as ReactPointerEvent, type RefObject, useEffect, useRef } from "react";
import type { Question } from "@/engine/config";
import { limits } from "@/engine/project";
import { t } from "@/i18n";
import { hangFrom } from "@/ui/Popup";
import { useDesk } from "./desk";
import { Editable } from "./Editable";
import { changeQuestion, moveQuestion, removeQuestion, retitle } from "./work";

type Props = {
  id: string;
  question: Question;
  index: number;
  fresh: RefObject<string | null>;
  noting: boolean;
  onNote: (id: string | null) => void;
  onAdd: (at: number) => void;
  openPanel: () => void;
  host: RefObject<HTMLDivElement | null>;
};

/** What the editor puts into one question: its name, its note, and the tools around it. */
export function QuestionParts({ id, question, index, fresh, noting, onNote, onAdd, openPanel, host }: Props) {
  const { work, config, selected, change, hold, duplicate, small } = useDesk();
  const name = useRef<HTMLSpanElement>(null);
  const chosen = selected === id;
  const count = work.ids.length;

  useEffect(() => {
    if (fresh.current !== id || !name.current) return;
    fresh.current = null;
    name.current.focus();
    getSelection()?.selectAllChildren(name.current);
  }, [fresh, id]);

  /** Drags the question to another place. The others make room at once. */
  const drag = (event: ReactPointerEvent) => {
    const root = host.current?.querySelector(".canvas")?.shadowRoot;
    if (event.button || !root) return;
    event.preventDefault();
    const stage = host.current?.closest<HTMLElement>(".stage");
    const scroller = stage && stage.scrollHeight > stage.clientHeight + 1 ? stage : null;
    let pointer = event.clientY;
    let frame = 0;
    const follow = () => {
      frame = requestAnimationFrame(follow);
      const { top, bottom } = scroller?.getBoundingClientRect() ?? { top: 0, bottom: innerHeight };
      const push = pointer < top + 56 ? -9 : pointer > bottom - 56 ? 9 : 0;
      if (push) (scroller ?? window).scrollBy(0, push);
      const sections = [...root.querySelectorAll<HTMLElement>("[data-question]")];
      const from = sections.findIndex((section) => section.dataset.question === question.key);
      const to = sections.filter((section, at) => at !== from && section.getBoundingClientRect().top + section.offsetHeight / 2 < pointer).length;
      if (from >= 0 && to !== from) hold((now) => moveQuestion(now, id, to));
    };
    const track = (moved: PointerEvent) => {
      pointer = moved.clientY;
    };
    const stop = () => {
      cancelAnimationFrame(frame);
      for (const [name, listener] of [["pointermove", track], ["pointerup", stop], ["pointercancel", stop]] as const) window.removeEventListener(name, listener);
      hold(null);
    };
    for (const [name, listener] of [["pointermove", track], ["pointerup", stop], ["pointercancel", stop]] as const) window.addEventListener(name, listener);
    frame = requestAnimationFrame(follow);
  };

  const add = (at: number, label: string, className = "") => (
    <button
      type="button"
      className={`tools-add ${className}`}
      popoverTarget="add-question"
      aria-label={label}
      title={label}
      onClick={(event) => {
        onAdd(at);
        hangFrom(event.currentTarget, "add-question");
      }}
    >
      <Plus size={18} strokeWidth={2.5} aria-hidden="true" />
    </button>
  );
  const tool = (title: string, Icon: LucideIcon, run: () => void, disabled = false) => (
    <button type="button" aria-label={title} title={title} disabled={disabled} onClick={run}>
      <Icon size={18} aria-hidden="true" />
    </button>
  );
  const full = count >= limits.questions;
  return (
    <>
      <Editable ref={name} slot={`name:${question.key}`} label={t("Name of the question")} value={question.name} placeholder={t("Name this question")} onChange={(text) => change((now) => retitle(now, id, text), `name-${id}`)} />
      {question.help || noting ? (
        <Editable
          slot={`help:${question.key}`}
          label={t("Note below the question")}
          value={question.help}
          multiline
          placeholder={t("Add a note")}
          onChange={(help) => change((now) => changeQuestion(now, id, { help }), `help-${id}`)}
          onFocus={() => onNote(id)}
          onBlur={() => onNote(null)}
        />
      ) : null}
      <div slot={`tools:${question.key}`} className="tools" data-chosen={chosen || undefined}>
        {index === 0 && !full ? add(0, t("Add a question at the top"), "tools-add-first") : null}
        {chosen ? (
          <div className="tools-bar" role="toolbar" aria-label={t("Tools for “{name}”", { name: question.name })}>
            {small ? (
              tool(t("Settings"), SlidersHorizontal, openPanel)
            ) : (
              <span className="tools-grip" title={t("Drag to another place")} onPointerDown={drag}>
                <GripVertical size={18} aria-hidden="true" />
              </span>
            )}
            {tool(t("Move up"), ArrowUp, () => change((now) => moveQuestion(now, id, index - 1)), index === 0)}
            {tool(t("Move down"), ArrowDown, () => change((now) => moveQuestion(now, id, index + 1)), index === count - 1)}
            {tool(full ? t("A calculator can hold up to {count} questions", { count: limits.questions }) : t("Duplicate"), Copy, () => duplicate(id), full)}
            {tool(count > 1 ? t("Delete question") : t("A calculator needs at least one question"), Trash2, () => change((now) => removeQuestion(now, id)), count < 2)}
          </div>
        ) : null}
        {full ? null : add(index + 1, t("Add a question below “{name}”", { name: question.name || config.title }))}
      </div>
    </>
  );
}
