"use client";
// What every part of the workspace knows about the open project.
import { createContext, useContext, useSyncExternalStore } from "react";
import type { Answers, Config, Kind } from "@/engine/config";
import type { Problem } from "@/engine/examine";
import type { Draft } from "@/engine/project";
import type { Written } from "@/engine/quote";
import type { Work } from "./work";

export type Tab = "question" | "money" | "look" | "visitors" | "test";
export type Ground = "white" | "dark" | "sun";
export type Desk = {
  work: Work;
  /** The same project as visitors get it: with texts in the language of the page. */
  config: Config;
  answers: Answers;
  setAnswers: (answers: Answers) => void;
  written: Written;
  problems: readonly Problem[];
  selected: string | null;
  select: (id: string | null) => void;
  /** Changes the project. Quick changes with the same label are undone in one step. */
  change: (to: (work: Work) => Work, label?: string) => void;
  /** Shows a change that is still going on, such as a drag. Nothing instead of a change keeps it. */
  hold: (to: ((work: Work) => Work) | null) => void;
  add: (kind: Kind, at?: number) => void;
  duplicate: (id: string) => void;
  /** Goes to the place of a mistake. */
  show: (problem: Problem) => void;
  /** The page the calculator is tried on. Nothing means one that goes with the theme. */
  ground: Ground | null;
  setGround: (ground: Ground) => void;
  small: boolean;
};
export const DeskContext = createContext<Desk | null>(null);
export function useDesk(): Desk {
  const desk = useContext(DeskContext);
  if (!desk) throw new Error("useDesk needs a workspace around it.");
  return desk;
}
/** Changes one part of the project, such as its tax. */
export function useSetDraft(): <K extends keyof Draft>(key: K, value: Draft[K], label?: string) => void {
  const { change } = useDesk();
  return (key, value, label = key) => change((work) => ({ ...work, draft: { ...work.draft, [key]: value } }), label);
}

const narrow = "(max-width: 900px)";
const listen = (tell: () => void) => {
  const query = matchMedia(narrow);
  query.addEventListener("change", tell);
  return () => query.removeEventListener("change", tell);
};
/** The screen of a phone, where the till is a dock at the bottom. */
export const useSmall = (): boolean =>
  useSyncExternalStore(
    listen,
    () => matchMedia(narrow).matches,
    () => false,
  );
