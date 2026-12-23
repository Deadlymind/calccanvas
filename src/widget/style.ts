// How a calculator looks. "page" borrows everything from the page around it:
// font, size and text colour are inherited, lines and fields are mixed from
// the text colour, and the accent is the colour of its links. The other looks
// bring their own colours and only use fonts that devices already have.
//
// A page can fine-tune all of them: --calc-accent, --calc-radius, --calc-font.

const frame = `
:host { display: block; }
* { box-sizing: border-box; }
[hidden] { display: none !important; }
.feeler { position: absolute; visibility: hidden; transition: color 1ms; }
.calc {
  /* What is only read aloud stays inside, also where the page around it scrolls. And nothing in here lies on top of that page. */
  position: relative;
  isolation: isolate;
  --round: var(--calc-radius, .5em);
  --line: color-mix(in srgb, currentColor 20%, transparent);
  --edge: color-mix(in srgb, currentColor 58%, transparent);
  --soft: color-mix(in srgb, currentColor 6%, transparent);
  --quiet: color-mix(in srgb, currentColor 84%, transparent);
  --field: transparent;
  --thumb: 1.5em;
  container: calc / inline-size;
  font-family: var(--calc-font, inherit);
  font-variant-numeric: lining-nums;
  text-align: start;
  overflow-wrap: break-word;
  -webkit-tap-highlight-color: transparent;
}
.counter { display: grid; gap: 1.5em; }
.questions-side { min-width: 0; }
header { padding-block-end: 1.25em; }
.title { font: inherit; font-size: 1.75em; font-weight: 700; line-height: 1.15; text-wrap: balance; margin: 0; }
.intro { margin: .5em 0 0; text-wrap: pretty; white-space: pre-line; }
.question { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: .5em 1em; align-items: baseline; padding-block: 1.1em; border-block-start: 1px solid var(--line); }
.head { display: contents; }
.name { font-weight: 600; min-width: 0; }
.cost { font-variant-numeric: lining-nums tabular-nums; text-align: end; }
.field, .help, .limit { grid-column: 1 / -1; min-width: 0; }
.help { margin: 0; font-size: .875em; color: var(--quiet); text-wrap: pretty; white-space: pre-line; }
.limit { margin: 0; font-size: .875em; font-weight: 600; text-wrap: pretty; }
[data-kind=switch] { grid-template-columns: minmax(0, 1fr) auto auto; }
[data-kind=switch] .field { grid-area: 1 / 3; align-self: center; }

input, select, textarea, button { font: inherit; color: inherit; margin: 0; letter-spacing: inherit; }
:is(button, a, input, select, textarea, .table):focus-visible, .card:has(:focus-visible) { outline: 3px solid var(--accent-text); outline-offset: 2px; }
.box { display: inline-flex; align-items: center; gap: .4em; min-height: 2.75em; padding-inline: .75em; border: 1px solid var(--edge); border-radius: var(--round); background: var(--field); }
.box:has(:focus-visible) { outline: 3px solid var(--accent-text); outline-offset: 2px; }
.box .number { width: calc(var(--digits, 3) * 1ch + .4em); min-width: 1.6em; padding: 0; border: 0; background: none; outline: 0; text-align: end; font-variant-numeric: lining-nums tabular-nums; appearance: textfield; direction: ltr; }
.number::-webkit-inner-spin-button, .number::-webkit-outer-spin-button { appearance: none; margin: 0; }
.unit { font-size: .875em; color: var(--quiet); }

.slide { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 1em; align-items: center; }
.ends { display: flex; justify-content: space-between; font-size: .75em; color: var(--quiet); font-variant-numeric: lining-nums tabular-nums; margin-block-start: -.35em; }
input[type=range] { --to: right; appearance: none; display: block; width: 100%; height: 2.75em; margin: 0; background: none; cursor: grab; touch-action: pan-y; }
[dir=rtl] input[type=range] { --to: left; }
input[type=range]:active { cursor: grabbing; }
input[type=range]::-webkit-slider-runnable-track { height: .5em; border-radius: 1em; background: linear-gradient(to var(--to), var(--accent) calc(var(--thumb) / 2 + var(--part) * (100% - var(--thumb))), var(--line) 0); }
input[type=range]::-moz-range-track { height: .5em; border-radius: 1em; background: linear-gradient(to var(--to), var(--accent) calc(var(--thumb) / 2 + var(--part) * (100% - var(--thumb))), var(--line) 0); }
input[type=range]::-webkit-slider-thumb { appearance: none; width: var(--thumb); height: var(--thumb); margin-block-start: calc((.5em - var(--thumb)) / 2); border: 0; border-radius: 50%; background: var(--accent); box-shadow: 0 0 0 3px var(--ground), 0 0 0 4px var(--line); }
input[type=range]::-moz-range-thumb { width: var(--thumb); height: var(--thumb); border: 0; border-radius: 50%; background: var(--accent); box-shadow: 0 0 0 3px var(--ground), 0 0 0 4px var(--line); }

.count { display: flex; align-items: center; gap: .5em; }
.step { display: grid; place-items: center; width: 2.75em; height: 2.75em; padding: 0; border: 1px solid var(--edge); border-radius: var(--round); background: var(--field); cursor: pointer; touch-action: manipulation; user-select: none; }
.step:hover { border-color: currentColor; }
.step[aria-disabled=true] { opacity: .4; cursor: not-allowed; }
.sign { display: inline-grid; width: 1.125em; height: 1.125em; flex: none; }
.sign svg { width: 100%; height: 100%; }

.switch { appearance: none; display: block; position: relative; width: 3em; height: 1.75em; border: 1px solid var(--edge); border-radius: 1em; background: var(--soft); cursor: pointer; }
.switch::before { content: ""; position: absolute; inset-block-start: 50%; inset-inline-start: .2em; width: 1.25em; height: 1.25em; border-radius: 50%; background: currentColor; translate: 0 -50%; }
.switch:checked { background: var(--accent); border-color: var(--accent); }
.switch:checked::before { inset-inline-start: calc(100% - 1.45em); background: var(--on-accent); }

.pick { position: relative; }
select { appearance: none; width: 100%; min-height: 2.75em; padding: .5em 2.5em .5em .75em; border: 1px solid var(--edge); border-radius: var(--round); background: var(--field); cursor: pointer; text-overflow: ellipsis; }
[dir=rtl] select { padding: .5em .75em .5em 2.5em; }
option { color: CanvasText; background: Canvas; }
.pick .sign { position: absolute; inset-block-start: calc(50% - .5625em); inset-inline-end: .75em; pointer-events: none; }
.date { min-height: 2.75em; padding: .5em .75em; border: 1px solid var(--edge); border-radius: var(--round); background: var(--field); }

.cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 8.5em), 1fr)); gap: .75em; }
.card { position: relative; display: flex; flex-direction: column; gap: .15em; padding: .75em; border: 1px solid var(--edge); border-radius: var(--round); background: var(--field); cursor: pointer; }
.card:hover { border-color: currentColor; }
.card:has(:checked) { border-color: var(--accent); box-shadow: inset 0 0 0 2px var(--accent); }
.card input { position: absolute; inset-block-end: .9em; inset-inline-end: .75em; width: 1.2em; height: 1.2em; accent-color: var(--accent); cursor: pointer; }
.picture { display: grid; place-items: center; width: 100%; aspect-ratio: 4 / 3; margin-block-end: .35em; }
.picture img { width: 100%; height: 100%; object-fit: contain; }
.card-name { font-weight: 600; hyphens: auto; }
@container calc (max-width: 20.5em) { .card-name { font-size: .9375em; } }
.card-price { margin-block-start: auto; padding-inline-end: 1.75em; font-variant-numeric: lining-nums tabular-nums; }
.card-price:empty { display: none; }
.card-name:has(+ :empty) { padding-inline-end: 1.75em; margin-block-end: auto; }

.bill { container: bill / inline-size; min-width: 0; padding: 1.5em; border-radius: var(--round); background: var(--soft); }
dl { margin: 0; }
.line { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 0 1em; padding-block: .4em; }
dt { min-width: 0; }
dd { margin: 0; text-align: end; font-variant-numeric: lining-nums tabular-nums; unicode-bidi: isolate; }
.line-detail { display: block; font-size: .875em; color: var(--quiet); }
.line-detail:empty { display: none; }
.sums { border-block-start: 1px solid var(--line); margin-block-start: .5em; padding-block-start: .5em; }
.total { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 0 1em; margin-block-start: .75em; padding-block: .75em; border-block-start: 2px solid currentColor; }
.total-name { font-weight: 600; }
.total-sum { font-size: min(2.25em, calc((100cqi - 2em) / (var(--signs, 8) * .62))); line-height: 1.15; white-space: nowrap; font-weight: 700; font-variant-numeric: lining-nums tabular-nums; letter-spacing: -.02em; margin-inline-start: auto; unicode-bidi: isolate; }
.after { margin: 0; padding: 0; border: 0; }
.trouble { margin: 0 0 .75em; font-weight: 600; }
.peek { position: sticky; inset-block-end: 0; z-index: 1; height: 0; }
.peek > div { position: absolute; inset: auto 0 0; display: flex; align-items: baseline; justify-content: space-between; gap: 1em; padding-block: .6em; background: var(--ground); border-block-start: 2px solid currentColor; }
.peek strong { white-space: nowrap; font-size: 1.5em; line-height: 1.2; font-variant-numeric: lining-nums tabular-nums; }

.ask { margin-block: .75em; scroll-margin-block: 1.75em; }
.main { display: inline-flex; align-items: center; justify-content: center; width: 100%; min-height: 3em; padding: .5em 1.25em; border: 0; border-radius: var(--round); background: var(--accent); color: var(--on-accent); font-weight: 600; text-decoration: none; text-align: center; cursor: pointer; }
.main:hover { filter: brightness(1.08); }
.ask-form { display: grid; gap: .75em; margin-block-start: .75em; }
.ask-field { display: grid; gap: .25em; font-size: .9375em; }
.ask-field :is(input, textarea), .manual { width: 100%; min-height: 2.75em; padding: .5em .75em; border: 1px solid var(--edge); border-radius: var(--round); background: var(--field); }
.ask-note { margin: .5em 0 0; font-size: .875em; color: var(--quiet); }
.actions { display: flex; flex-wrap: wrap; gap: 0 1.25em; margin-block-start: .25em; }
.act { display: inline-flex; align-items: center; gap: .45em; min-height: 2.75em; padding: 0; border: 0; background: none; font-size: .9375em; text-align: start; cursor: pointer; }
.act:hover { text-decoration: underline; text-underline-offset: .25em; }
.act[aria-disabled=true] { opacity: .6; cursor: not-allowed; text-decoration: none; }
.act .sign { width: 1em; height: 1em; }
.manual-label { display: grid; gap: .25em; font-size: .875em; }
.foot { margin: .75em 0 0; font-size: .875em; color: var(--quiet); text-wrap: pretty; white-space: pre-line; }
.spoken { position: absolute; width: 1px; height: 1px; margin: 0; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }

.comparison { margin-block-start: 2em; }
.comparison-title { font: inherit; font-size: 1.25em; font-weight: 700; margin: 0 0 .5em; scroll-margin-block: 1em 11em; }
.table { overflow-x: auto; }
table { width: 100%; border-collapse: collapse; }
.table :is(td, th) { padding: .6em .75em; border-block-start: 1px solid var(--line); text-align: start; vertical-align: baseline; font-weight: 400; min-width: 7.5em; }
.table thead :is(td, th) { border: 0; }
.table tr > :first-child { padding-inline-start: 0; min-width: 6em; color: var(--quiet); }
[data-differs] td { font-weight: 600; }
.kept-name { display: block; }
.kept-total { font-size: 1.5em; font-variant-numeric: lining-nums tabular-nums; }
[data-lowest] { text-decoration: underline; text-decoration-color: var(--accent); text-decoration-thickness: .15em; text-underline-offset: .2em; }
.table tfoot .act { margin-inline-end: 1em; text-decoration: underline; text-underline-offset: .25em; }

@container calc (min-width: 46em) {
  .counter { grid-template-columns: minmax(0, 1.4fr) minmax(17em, 1fr); gap: 2.5em; align-items: start; }
  .bill { position: sticky; inset-block-start: min(1.25em, calc(100cqb - var(--tall, 0px) - 1.25em)); }
  .peek { display: none; }
  .title { font-size: 2.125em; }
}
@container calc (max-width: 24em) {
  .slide { grid-template-columns: minmax(0, 1fr); gap: .25em; }
  .slide .box { justify-self: start; }
  .cards { grid-template-columns: repeat(auto-fill, minmax(min(100%, 7.5em), 1fr)); }
  .bill { padding: 1.125em; }
}
@media (prefers-reduced-motion: no-preference) {
  .line { animation: arrive .18s ease-out; }
  .switch, .switch::before { transition: background-color .16s, inset-inline-start .16s; }
  @keyframes arrive { from { opacity: 0; translate: 0 -.4em; } }
}
.dated { display: none; }
.calc[data-alone] { max-width: 68em; margin-inline: auto; padding: clamp(1em, 4vw, 3em); }
`;

/** The looks with colours of their own stand on a surface. */
const surface = `
.calc:not([data-style=page]) { font-size: 16px; line-height: 1.5; letter-spacing: normal; font-weight: 400; background: var(--surface); color: var(--ink); padding: clamp(18px, 4vw, 34px); border-radius: var(--round); }
.calc[data-style=page] .bill { padding: 1.5em; }
`;

const classic = `
.calc[data-style=classic] { --surface: #fff; --ink: #26252b; --round: var(--calc-radius, 10px); font-family: var(--calc-font, system-ui, sans-serif); border: 1px solid #dddbe3; border-block-start: 6px solid var(--accent); }
[data-style=classic] .title { font-family: var(--calc-font, Georgia, "Times New Roman", serif); font-weight: 500; letter-spacing: -.02em; }
[data-style=classic] .bill { background: color-mix(in srgb, var(--accent) 8%, #fff); }
`;

const counter = `
.calc[data-style=counter] { --surface: #e6e3f2; --ink: #211b3f; --quiet: #5b5480; --line: #c9c3de; --edge: #8c84b5; --field: #fff; --round: var(--calc-radius, 14px); --thumb: 1.75em; font-family: var(--calc-font, Lexend, ui-rounded, "SF Pro Rounded", "Segoe UI", system-ui, sans-serif); border-radius: calc(var(--round) * 1.8); }
[data-style=counter] .title { letter-spacing: -.03em; font-weight: 650; }
[data-style=counter] :is(.step, .card, .box, select, .date) { border-color: transparent; box-shadow: 0 .2em 0 #bdb6dc; }
[data-style=counter] .step:active:not([aria-disabled=true]) { translate: 0 .15em; box-shadow: 0 .05em 0 #bdb6dc; }
[data-style=counter] .card:has(:checked) { box-shadow: inset 0 0 0 3px var(--accent), 0 .2em 0 #bdb6dc; }
[data-style=counter] input[type=range]::-webkit-slider-thumb { border-radius: .45em; background: #fff; box-shadow: 0 .2em 0 #bdb6dc, inset 0 0 0 1px #8c84b5; }
[data-style=counter] input[type=range]::-moz-range-thumb { border-radius: .45em; background: #fff; box-shadow: 0 .2em 0 #bdb6dc, inset 0 0 0 1px #8c84b5; }
[data-style=counter] .bill { --quiet: #c4bde4; --line: #4a4180; --edge: #9a91c9; --field: transparent; background: #2a2350; color: #f1effa; border-radius: calc(var(--round) * 1.4); }
[data-style=counter] .total { background: #c4e7b8; color: #1b2b14; border: 0; border-radius: var(--round); padding: .6em 1em; box-shadow: inset 0 .2em .35em rgb(27 43 20 / .28); }
[data-style=counter] .main { background: #cf4317; color: #fff; box-shadow: 0 .25em 0 #8f2a0b; }
[data-style=counter] .bill :is(button, a, input, textarea):focus-visible { outline-color: #fff; }
`;

const night = `
.calc[data-style=night] { --surface: #141a22; --ink: #e9eef4; --quiet: #a9b5c3; --line: #2f3a47; --edge: #74849a; --field: #1c242f; --round: var(--calc-radius, 6px); font-family: var(--calc-font, system-ui, sans-serif); }
[data-style=night] .title { font-weight: 600; letter-spacing: -.02em; }
[data-style=night] .bill { background: #1c242f; border-block-start: 3px solid var(--accent); }
`;

const poster = `
.calc[data-style=poster] { --surface: #fff; --ink: #14121c; --line: #14121c; --edge: #14121c; --quiet: #4a4656; --round: 0px; font-family: var(--calc-font, "Helvetica Neue", Arial, sans-serif); border: 3px solid #14121c; border-radius: 0; }
[data-style=poster] .title { font-weight: 900; font-size: 2.75em; line-height: .98; letter-spacing: -.045em; }
[data-style=poster] .question { border-block-start-width: 3px; }
[data-style=poster] :is(.box, .step, .card, select, .date) { border-width: 2px; }
[data-style=poster] .card:has(:checked) { background: var(--accent); color: var(--on-accent); }
[data-style=poster] input[type=range]::-webkit-slider-thumb { border-radius: 0; width: 1.1em; box-shadow: none; background: #14121c; }
[data-style=poster] input[type=range]::-moz-range-thumb { border-radius: 0; width: 1.1em; box-shadow: none; background: #14121c; }
[data-style=poster] input[type=range]::-webkit-slider-runnable-track { border-radius: 0; }
[data-style=poster] .switch, [data-style=poster] .switch::before { border-radius: 0; }
[data-style=poster] .bill { --quiet: currentColor; background: var(--accent); color: var(--on-accent); --line: currentColor; --edge: currentColor; }
[data-style=poster] .bill :focus-visible { outline-color: currentColor; }
[data-style=poster] .total { border-width: 3px; }
[data-style=poster] .total-sum { font-size: min(3em, calc(100cqi / (var(--signs, 8) * .58))); font-weight: 900; letter-spacing: -.05em; }
[data-style=poster] .main { background: #14121c; color: #fff; }
`;

const sketch = `
.calc[data-style=sketch] { --surface: #fff; --ink: #2b3444; --quiet: #526076; --line: #b9c2d0; --edge: #2b3444; --wobble: 15px 225px 15px 255px / 255px 15px 225px 15px; --round: var(--calc-radius, 8px); font-family: var(--calc-font, "Segoe Print", "Bradley Hand", "Chalkboard SE", "Comic Sans MS", cursive); border: 2px solid #2b3444; border-radius: 255px 15px 225px 15px / 15px 225px 15px 255px; }
[data-style=sketch] .title { font-weight: 700; }
[data-style=sketch] .question { border-block-start: 2px dashed var(--line); }
[data-style=sketch] :is(.box, .step, .card, select, .date, .main, .ask-field input, .ask-field textarea) { border: 2px solid var(--edge); border-radius: var(--wobble); }
[data-style=sketch] .card:has(:checked) { box-shadow: none; background: color-mix(in srgb, var(--accent) 18%, #fff); border-color: var(--accent); }
[data-style=sketch] .bill { background: color-mix(in srgb, var(--accent) 9%, #fff); border: 2px solid var(--edge); border-radius: var(--wobble); }
`;

/** On paper, every look is the same: what was chosen and what it costs, in black. */
const paper = `
@media print {
  .questions, .actions, .ask, .peek, .manual-label, .comparison tfoot { display: none !important; }
  .calc, .bill, .total { --quiet: #444 !important; --line: #999 !important; padding: 0 !important; border: 0 !important; border-radius: 0 !important; background: none !important; color: #000 !important; box-shadow: none !important; }
  .counter { display: block !important; }
  .bill { position: static !important; }
  .total { padding-block: .75em !important; border-block-start: 2px solid #000 !important; }
  .dated { display: block; margin: .5em 0 0; }
}
`;

export const css = [frame, surface, classic, counter, night, poster, sketch, paper].join("").replace(/\s*\n\s*/g, "");
