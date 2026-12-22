"use client";
// The exported calculator inside this app.
import { type ReactNode, type Ref, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useSyncExternalStore } from "react";
import type { Answers, Config } from "@/engine/config";
import { rtl } from "@/i18n";
import { useLocale } from "@/use-locale";
import { FirstState } from "./FirstState";
import { mount } from "./kit";
import type { Widget } from "./runtime";
import { css } from "./style";
import { wordsOf } from "./words";

type Props = {
  config: Config;
  /** The answers it opens with, or that somebody else has given meanwhile. */
  answers?: Answers;
  onAnswers?: (answers: Answers) => void;
  /** Leaves slots for the fields of the editor, which are the children. */
  editing?: boolean;
  /** More rules for inside the calculator. */
  extraCss?: string;
  className?: string;
  children?: ReactNode;
  ref?: Ref<Widget | null>;
  /** Changes when the page around the calculator looks different. */
  place?: string;
};
// The server has no layout to wait for.
const useBeforePaint = typeof window === "undefined" ? useEffect : useLayoutEffect;
const never = () => () => undefined;

export function Calculator({ config, answers, onAnswers, editing = false, extraCss = "", className, children, ref, place }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const widget = useRef<Widget | null>(null);
  const tell = useRef(onAnswers);
  const language = useLocale();
  const drawn = useSyncExternalStore(
    never,
    () => true,
    () => false,
  );
  // biome-ignore lint/correctness/useExhaustiveDependencies: the words change with the language
  const settings = useMemo(() => ({ config, editing, css: css + extraCss, words: wordsOf(), language, rtl: rtl() }), [config, editing, extraCss, language]);
  const latest = useRef(settings);

  useBeforePaint(() => {
    tell.current = onAnswers;
  });
  useBeforePaint(() => {
    if (!host.current) return;
    const made = mount(host.current, { ...latest.current, answers, onAnswers: (next) => tell.current?.(next) });
    widget.current = made;
    return () => {
      made.destroy();
      widget.current = null;
    };
    // Later answers and settings are handed on below.
  }, []);
  useBeforePaint(() => {
    if (latest.current === settings) return;
    latest.current = settings;
    widget.current?.update(settings);
  }, [settings]);
  useBeforePaint(() => {
    const now = widget.current?.answers();
    if (!answers || !now || Object.keys(answers).every((key) => !(key in now) || now[key] === answers[key])) return;
    widget.current?.answer(answers);
  }, [answers]);
  useBeforePaint(() => {
    if (place !== undefined) widget.current?.adapt();
  }, [place]);
  useImperativeHandle(ref, () => widget.current as Widget);

  return (
    <div ref={host} className={className} data-user-content="">
      {drawn ? children : <FirstState config={config} answers={answers} />}
    </div>
  );
}
