![The till on the home page of CalcCanvas: castles, hours and extras are keys, and the receipt comes out of a slot with every line and its price](.github/screenshot.jpg)

# CalcCanvas

**[calccanvas.deadlymind.com](https://calccanvas.deadlymind.com)**

A price calculator for your own website. You write on the calculator itself: questions, prices, rules. Then you paste one block of code into a page, and your visitors see the total change as they choose. No account, no upload, no advertising.

It is one of the free [Loadout](https://deadlymind.com/en/loadout) apps.

## What it does

- **You edit the real thing.** Every text is written where it stands. A plus between two questions adds another one there. Questions are dragged, copied and deleted, and every step can be undone.
- **Seven kinds of question.** Slider, stepper, number, switch, list, pictures and date. One kind turns into another and keeps its name and as much of its price as the new kind can use.
- **Prices.** For each piece or option, by volume (for the whole order or only for the pieces above a step), or as a formula.
- **Formulas that read like sums.** `rate * roundup(children / 12)`: short names, eleven functions, comparisons, percentages. Below the formula, the values run through it. A mistake is explained in words, and a misspelt name gets a suggestion. Where a formula may mean something else, as `200 + 10%` does, the editor asks.
- **Questions that wait for their turn.** Any question can depend on other answers, picked from menus or written as a formula.
- **A whole estimate.** Base fee, lines of your own such as a weekend surcharge, a discount from a certain amount, a minimum order, tax on top or included, a deposit. 48 currencies, rounded the way each one is.
- **A price test.** The editor looks for the smallest and the largest order by itself. Typical orders can be kept, and after a change each of them shows the difference. Answers for which a formula has no price are found as well.
- **Six looks.** One of them takes the typeface, the text colour, the background and the colour of the links from the page it stands on, also when that page turns dark.
- **Requests.** By mail, with the estimate written out line by line, or with a form that posts to an address of yours. Visitors can also compare up to three estimates, copy them and print them.
- **On to the invoice.** The estimate in the editor can be saved as CSV or sent to another Loadout app, with one row for every line, the discount and the minimum order included. The rows and their tax come to exactly the total.
- **Three ways out.** Code that blends in, a sealed frame for website builders that remove scripts, or an HTML page of its own. Each carries everything it needs.
- **Several projects,** kept in the browser, and saved and opened as files. Files from the classic design open, too.

Twenty languages, light and dark, on phones too.

## Two designs

Two designs of this app live at the same address: the classic one, which visitors see first, and this new one. The button in the header changes between them, and a cookie remembers the choice. The branch `new-design` holds the finished state of the new design, [`main`](https://github.com/Deadlymind/calccanvas/tree/main) the classic one. `.github/workflows/publish.yml` on `main` builds both and publishes them together, and `src/design/` explains how the change works.

The classic design keeps no projects in the browser. The files it saves open here. A calculator on another website needs neither of the two: all of it is in the code.

## Privacy

Everything happens in the browser. Projects are kept in its storage, and the privacy page says how many there are and clears them. The one cookie there is remembers the design if you change it. An exported calculator loads nothing, sets no cookies and reports nothing back. It can only send something if you switch requests on, and then it goes to your address when a visitor presses the button.

Exported files contain your prices and formulas in plain view, as any calculator on a web page does.

## How it is built

A static [Next.js](https://nextjs.org) site in strict TypeScript. The calculator itself uses no library.

- **One calculator, everywhere.** [`runtime.ts`](src/widget/runtime.ts) draws it into a shadow root. The home page, the editor and every exported file run this same function: [`export.ts`](src/widget/export.ts) writes down the source of four functions and adds the project to it. A unit test runs that source in an empty context to make sure that nothing is missing.
- **The editor writes through the wall.** While it is being edited, the calculator leaves slots where its texts would be, and the editor puts its own fields into them. The calculator knows nothing about its editor.
- **Amounts are exact.** [`number.ts`](src/engine/number.ts) holds every value as a fraction of two whole numbers. A line is rounded once, when it becomes money, halves away from zero.
- **A small language for rules.** [`formula.ts`](src/engine/formula.ts) reads and evaluates it, without `eval`. Mistakes carry their place and a sentence with gaps, so they can be underlined, translated and explained. Questions may use each other’s prices; when that goes round in circles, the circle is named.
- **The two ends of a price list** cannot be read off when prices are formulas. [`extremes.ts`](src/engine/extremes.ts) tries out the ends of every question, both sides of every volume step and of every number that a formula compares with, a few milliseconds at a time. Up to 3,000 combinations it tries them all; beyond that it improves one answer after the other. Then it moves every number through its whole range, because a price can have a dip in the middle.
- **Borrowed colours stay readable.** The link colour of the host page is moved towards its text colour until it can be told from the background.

`src/engine` is the arithmetic and knows nothing about React. `src/widget` is the calculator, `src/editor` the workspace, `src/home` the front page, `src/guide` the manual, `src/formula` what makes formulas visible, `src/ui` the keys and displays of the till, `src/kit` what all Loadout apps share.

## Development

Needs Node.js 26.

```sh
npm ci
npm run dev      # http://localhost:3000
npm run check    # lint, types, unit tests and a production build
npm run e2e      # browser tests against the built site
```

`npm run build` writes the site to `out/`. A push to `main` builds both designs, tries them in a browser and publishes them.
