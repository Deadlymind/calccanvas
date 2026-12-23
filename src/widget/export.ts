// Writes a calculator down as one piece of HTML that needs nothing else: no
// server, no library, not even CalcCanvas. It carries the source of the very
// functions the editor runs, so both always come to the same total.
import type { Config, Style } from "../engine/config";
import { createFormula } from "../engine/formula";
import { createMath } from "../engine/number";
import { createQuote } from "../engine/quote";
import { locale, rtl } from "../i18n";
import { createWidget } from "./runtime";
import { css } from "./style";
import { wordsOf } from "./words";

const escapeHtml = (text: string) => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
/** Data inside a script element: nothing in it can end the script. */
const data = (value: unknown) => JSON.stringify(value).replaceAll("<", "\\u003c").replaceAll("\u2028", "\\u2028").replaceAll("\u2029", "\\u2029");
/** The same for code, where "<" may be a comparison. It only matters where a tag could begin or end. */
const code = (source: string) => source.replace(/<(?=\/script|!--|script)/gi, "\\x3c");

/** The sentences only the editor needs stay at home. */
const lean = ({ trials: _, ...config }: Config) => ({ ...config, trials: [] });

/** Tells several calculators on one page apart. */
const nameOf = (config: Config): string => {
  const text = JSON.stringify(lean(config));
  let sum = 0;
  for (let index = 0; index < text.length; index += 1) sum = (sum * 31 + text.charCodeAt(index)) >>> 0;
  return `c${sum.toString(36)}`;
};

function program(config: Config, alone: boolean): string {
  const settings = { config: lean(config), words: wordsOf(), css, language: locale(), rtl: rtl(), alone };
  return code(`(() => {
const math = (${createMath})();
const formula = (${createFormula})(math);
const quotes = (${createQuote})(math, formula);
const place = document.querySelector('[data-calccanvas="${nameOf(config)}"]:not([data-ready])');
if (!place) return;
place.dataset.ready = "";
(${createWidget})(math, formula, quotes)(place, `) + `${data(settings)});
})();`;
}

/** Paste it into a page: the calculator takes on the look of that page. */
export const snippet = (config: Config): string => `<!-- ${config.title.replace(/--+|[<>]/g, " ").trim()}, made with CalcCanvas -->\n<div data-calccanvas="${nameOf(config)}"></div>\n<script>${program(config, false)}</script>`;

/** What lies around a calculator that brings a surface of its own. */
const mats: Record<Style, string> = { page: "", classic: "#eceaf1", counter: "#cdc5ea", night: "#090d12", poster: "#e8e4ea", sketch: "#e3e9f1" };
const paper = "@media print{html{color-scheme:light}body{padding:0;background:none}}";
const dress = (style: Style, sealed: boolean): string => {
  // Without colours of its own, a page follows the device, and a frame stays white: it cannot see what is around it.
  if (style === "page") return sealed ? "html{color-scheme:light}body{margin:0;background:#fff}" : "html{color-scheme:light dark}body{margin:0}";
  return `html{color-scheme:${style === "night" ? "dark" : "light"}}body{margin:0${sealed ? "" : `;padding:clamp(10px,3vw,40px);background:${mats[style]}`}}`;
};

/** A page of its own, or one that goes into a sealed frame. */
export const page = (config: Config, sealed = false): string => `<!doctype html>
<html lang="${escapeHtml(locale())}" dir="${rtl() ? "rtl" : "ltr"}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(config.title)}</title>
<style>${dress(config.style, sealed)}body{font:16px/1.5 system-ui,sans-serif}${paper}</style>
</head>
<body>
<div data-calccanvas="${nameOf(config)}"></div>
<script>${program(config, true)}</script>
</body>
</html>
`;

/** For places that do not allow scripts: the page in a frame that is cut off from everything around it. */
export const frame = (config: Config, height: number): string =>
  `<iframe title="${escapeHtml(config.title)}" lang="${escapeHtml(locale())}" sandbox="allow-scripts allow-modals allow-forms allow-popups allow-popups-to-escape-sandbox" allow="clipboard-write" style="width:100%;height:${Math.ceil(height)}px;border:0" srcdoc="${escapeHtml(page(config, true))}"></iframe>`;
