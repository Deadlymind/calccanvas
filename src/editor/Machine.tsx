"use client";
import { ChevronDown, Code, Coins, Download, FlaskConical, type LucideIcon, Palette, SlidersHorizontal, TriangleAlert, Users } from "lucide-react";
import { type KeyboardEvent, useEffect, useRef } from "react";
import { plural, t } from "@/i18n";
import { Display } from "@/ui/Display";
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
const panels = { question: QuestionPanel, money: MoneyPanel, look: LookPanel, visitors: VisitorsPanel, test: TestOrders };

type Props = {
  tab: Tab;
  /** On a phone the panel is folded away until one of its keys is pressed. */
  open: boolean;
  onTab: (tab: Tab, open: boolean) => void;
  onDownload: () => void;
  onEmbed: () => void;
};
/** The till beside the calculator: its settings, the display and the keys that hand it over. */
export function Machine({ tab: wanted, open, onTab, onDownload, onEmbed }: Props) {
  const { written, problems, show, small, selected } = useDesk();
  const tab = wanted === "test" && !small ? "question" : wanted;
  const tabs: Tab[] = ["question", "money", "look", "visitors", ...(small ? (["test"] as const) : [])];
  const body = useRef<HTMLDivElement>(null);
  const Panel = panels[tab];
  // biome-ignore lint/correctness/useExhaustiveDependencies: another panel or question begins at its top
  useEffect(() => {
    body.current?.scrollTo(0, 0);
  }, [tab, selected]);
  const turn = (event: KeyboardEvent<HTMLElement>) => {
    const forward = document.documentElement.dir === "rtl" ? "ArrowLeft" : "ArrowRight";
    const at = tabs.indexOf(tab);
    const next = event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1 : event.key === forward ? (at + 1) % tabs.length : /^Arrow(Left|Right)$/.test(event.key) ? (at + tabs.length - 1) % tabs.length : -1;
    if (next < 0) return;
    event.preventDefault();
    onTab(tabs[next], open);
    event.currentTarget.querySelectorAll("button")[next]?.focus();
  };
  const lost = written.quote.faults.length > 0;
  return (
    <aside className="machine enamel" aria-label={t("Settings")} data-open={open || undefined}>
      <div className="machine-tabs" role="tablist" aria-label={t("Settings")} onKeyDown={turn}>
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
        <Panel />
      </div>
      <div className="machine-foot">
        {problems.length ? (
          <button type="button" className="problem-key" onClick={() => show(problems[0])}>
            <TriangleAlert size={20} aria-hidden="true" />
            {plural(problems.length, "{count} formula needs attention", "{count} formulas need attention")}
          </button>
        ) : null}
        <Display label={lost ? t("No price for these answers") : wordsOf().total} total={lost ? "?" : written.total} />
        <button type="button" className="key machine-download" data-tone="action" onClick={onDownload}>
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
