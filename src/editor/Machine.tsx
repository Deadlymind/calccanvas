"use client";
import { ChevronDown, CircleQuestionMark, Code, Coins, Download, FlaskConical, type LucideIcon, Palette, SlidersHorizontal, TriangleAlert, Users } from "lucide-react";
import { useEffect, useRef } from "react";
import { plural, t } from "@/i18n";
import { Display } from "@/ui/Display";
import { turnTabs } from "@/ui/tabs";
import { wordsOf } from "@/widget/words";
import { type Tab, useDesk } from "./desk";
import { LookPanel } from "./panel/LookPanel";
import { MoneyPanel } from "./panel/MoneyPanel";
import { QuestionPanel } from "./panel/QuestionPanel";
import { VisitorsPanel } from "./panel/VisitorsPanel";
import { TestOrders } from "./TestOrders";
import "./machine.css";
import "./panel/panel.css";

const titleOf = (tab: Tab): string => ({ question: t("Question"), money: t("Money"), look: t("Look"), visitors: t("Visitors"), test: t("Test") })[tab];
const icons: Record<Tab, LucideIcon> = { question: SlidersHorizontal, money: Coins, look: Palette, visitors: Users, test: FlaskConical };
const panels = { question: QuestionPanel, money: MoneyPanel, look: LookPanel, visitors: VisitorsPanel };

type Props = {
  tab: Tab;
  /** On a phone the panel is folded away until one of its keys is pressed. */
  open: boolean;
  onTab: (tab: Tab, open: boolean) => void;
  onDownload: () => void;
  onEmbed: () => void;
  onSaveBill: () => void;
};
/** The till beside the calculator: its settings, the display and the keys that hand it over. */
export function Machine({ tab: wanted, open, onTab, onDownload, onEmbed, onSaveBill }: Props) {
  const { written, problems, doubts, extremes, show, setAnswers, small, selected } = useDesk();
  const tab = wanted === "test" && !small ? "question" : wanted;
  const tabs: Tab[] = ["question", "money", "look", "visitors", ...(small ? (["test"] as const) : [])];
  const body = useRef<HTMLDivElement>(null);
  const Panel = tab === "test" ? null : panels[tab];
  // biome-ignore lint/correctness/useExhaustiveDependencies: another panel or question begins at its top
  useEffect(() => {
    body.current?.scrollTo(0, 0);
  }, [tab, selected]);
  useEffect(() => {
    const panel = body.current;
    if (!panel) return;
    // A key that turns up below takes room away from the panel. Whoever is typing goes on seeing the field.
    const watch = new ResizeObserver(() => {
      const field = document.activeElement;
      if (field && panel.contains(field)) (field.closest(".formula, .text-field, .amount") ?? field).scrollIntoView({ block: "nearest" });
    });
    watch.observe(panel);
    return () => watch.disconnect();
  }, []);
  const lost = written.quote.faults.length > 0;
  const unpriced = extremes?.lost;
  return (
    <aside className="machine enamel" aria-label={t("Settings")} data-open={open || undefined}>
      <div className="machine-tabs" role="tablist" aria-label={t("Settings")} onKeyDown={turnTabs(tabs.indexOf(tab), tabs.length, (next) => onTab(tabs[next], open))}>
        {tabs.map((one) => {
          const Icon = icons[one];
          const chosen = one === tab && (open || !small);
          return (
            <button key={one} type="button" role="tab" id={`tab-${one}`} aria-selected={chosen} aria-controls="machine-panel" tabIndex={one === tab ? 0 : -1} onClick={() => onTab(one, !(small && chosen))}>
              <Icon size={20} aria-hidden="true" />
              {titleOf(one)}
            </button>
          );
        })}
      </div>
      <div ref={body} className="machine-panel" role="tabpanel" id="machine-panel" aria-labelledby={`tab-${tab}`} hidden={small && !open}>
        {small ? (
          <button type="button" className="icon-button machine-close" aria-label={t("Close")} onClick={() => onTab(tab, false)}>
            <ChevronDown size={22} aria-hidden="true" />
          </button>
        ) : null}
        {Panel ? <Panel /> : <TestOrders onSave={onSaveBill} />}
      </div>
      <div className="machine-foot">
        {problems.length ? (
          <button type="button" className="problem-key" onClick={() => show(problems[0])}>
            <TriangleAlert size={20} aria-hidden="true" />
            {plural(problems.length, "{count} formula needs attention", "{count} formulas need attention")}
          </button>
        ) : doubts.length ? (
          <button type="button" className="problem-key" data-mild="" onClick={() => show(doubts[0])}>
            <CircleQuestionMark size={20} aria-hidden="true" />
            {plural(doubts.length, "Have a look at {count} formula", "Have a look at {count} formulas")}
          </button>
        ) : unpriced ? (
          <button type="button" className="problem-key" data-mild="" title={t("Show them")} onClick={() => setAnswers(unpriced)}>
            <CircleQuestionMark size={20} aria-hidden="true" />
            {t("Some answers have no price")}
          </button>
        ) : null}
        <Display label={lost ? t("No price for these answers") : wordsOf().total} brief={t("Total")} total={written.total} />
        {/* The second click of a double click is no second file. */}
        <button type="button" className="key machine-download" data-tone="action" onClick={(event) => event.detail < 2 && onDownload()}>
          <Download size={20} aria-hidden="true" />
          {t("Download HTML")}
        </button>
        <button type="button" className="key machine-embed" onClick={onEmbed}>
          <Code size={20} aria-hidden="true" />
          <span>{t("Embed")}</span>
        </button>
      </div>
    </aside>
  );
}
