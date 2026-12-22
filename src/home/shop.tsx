"use client";
// The shop on the home page. The till, the three websites and the rules all
// work with the same calculator, so what a visitor changes shows everywhere.
import { createContext, type ReactNode, useCallback, useContext, useMemo, useState } from "react";
import type { Answers, Config } from "@/engine/config";
import { quotes, today } from "@/engine/kit";
import { type Draft, settleTexts } from "@/engine/project";
import type { Written } from "@/engine/quote";
import { fromTemplate } from "@/engine/templates";
import { useLocale } from "@/use-locale";
import { wordsOf } from "@/widget/words";

export type Shop = {
  draft: Draft;
  config: Config;
  answers: Answers;
  written: Written;
  setDraft: (next: Draft | ((before: Draft) => Draft)) => void;
  setAnswers: (answers: Answers) => void;
  answer: (key: string, value: Answers[string]) => void;
  /** Something is different from the way the shop opened. */
  touched: boolean;
  reopen: () => void;
};
const Counter = createContext<Shop | null>(null);
const opening = fromTemplate("castle");

export function ShopProvider({ children }: { children: ReactNode }) {
  const language = useLocale();
  const [draft, setDraft] = useState(opening);
  const [answers, setAnswers] = useState<Answers>(() => quotes.begin(settleTexts(opening, "en")));
  const config = useMemo(() => settleTexts(draft, language), [draft, language]);
  const written = useMemo(() => quotes.write(config, answers, today(), wordsOf()), [config, answers]);
  const answer = useCallback((key: string, value: Answers[string]) => setAnswers((before) => ({ ...before, [key]: value })), []);
  const reopen = useCallback(() => {
    setDraft(opening);
    setAnswers(quotes.begin(settleTexts(opening, "en")));
  }, []);
  const touched = draft !== opening || config.questions.some((question) => answers[question.key] !== question.start);
  const shop = useMemo(() => ({ draft, config, answers, written, setDraft, setAnswers, answer, touched, reopen }), [draft, config, answers, written, answer, touched, reopen]);
  return <Counter value={shop}>{children}</Counter>;
}

export function useShop(): Shop {
  const shop = useContext(Counter);
  if (!shop) throw new Error("useShop needs a ShopProvider around it.");
  return shop;
}
