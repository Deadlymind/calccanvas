import type { ReactNode } from "react";
import { Bench } from "@/guide/Bench";
import { Dress } from "@/guide/Dress";
import { KeyTable } from "@/guide/KeyTable";
import { Kinds } from "@/guide/Kinds";
import { Sums } from "@/guide/Sums";
import { Volume } from "@/guide/Volume";
import { Waits } from "@/guide/Waits";
import { metaOf } from "../meta";
import "@/ui/fields.css";
import "@/ui/roll.css";
import "@/guide/guide.css";

export const metadata = metaOf("/guide/", "How it works", "Questions, prices, formulas and the ways to put a calculator on your website. Nearly everything can be tried out on the page.");

const parts = {
  steps: "From template to website",
  kinds: "Seven kinds of question",
  prices: "Four kinds of price",
  formulas: "Formulas that read like sums",
  conditions: "Questions that wait for their turn",
  total: "From the first line to the total",
  looks: "What the calculator takes over from a page",
  website: "Three ways onto your website",
  requests: "Requests for a quote",
  files: "Projects, files and keys",
} as const;

const steps = [
  ["Open a template", "Six finished calculators are there to be changed, from castle hire to moving house. A blank one is there for starting from nothing."],
  ["Write on it", "Click a text in the calculator and type. A plus sits between the questions and adds another one in that place."],
  ["Give the answers a price", "Choose a question and its price stands beside it: for each piece, for each option, by volume or as a formula."],
  ["Keep a few orders", "An order you keep remembers its total. Change a price later, and it shows the difference."],
  ["Put it on your website", "Copy the code into your page, or download the calculator as a page of its own."],
] as const;

const prices = [
  ["No price", "For things you need to know but do not charge for. The answer still stands on the estimate, and formulas can use it."],
  ["For each", "So much for every hour, guest or metre. A switch has one price, and in a list every option has its own."],
  ["Volume", "The more, the cheaper. Set the steps yourself, and decide whether a step counts for the whole order or only for the pieces above it."],
  ["Formula", "For everything else. A formula can use every answer in the calculator."],
] as const;

const ways = [
  ["Code that blends in", "One block of code for an HTML field of your page. It carries the whole calculator, so your website loads nothing from anywhere else."],
  ["Sealed frame", "For website builders that remove scripts. It counts just the same, but it cannot take on the look of your page."],
  ["Download HTML", "The calculator as a page of its own, to upload or to send to a customer. It works without a connection."],
] as const;

const fields = [
  ["name", "Who is asking"],
  ["email", "Where your answer goes"],
  ["phone", "Only if you ask for it"],
  ["message", "Only if you leave room for one"],
  ["quote", "The whole estimate as text, line by line"],
  ["total", "The total as the visitor saw it"],
  ["currency", "The currency as three letters"],
  ["answers", "Every answer by its short name, as JSON"],
] as const;

function Part({ id, children, wide = false }: { id: keyof typeof parts; children: ReactNode; wide?: boolean }) {
  return (
    <section className="manual-part" id={id} data-wide={wide || undefined} aria-labelledby={`${id}-title`}>
      {children}
    </section>
  );
}
function Words({ id, children }: { id: keyof typeof parts; children: ReactNode }) {
  return (
    <div className="manual-words">
      <h2 id={`${id}-title`}>{parts[id]}</h2>
      {children}
    </div>
  );
}

export default function Page() {
  return (
    <article className="wide manual">
      <div className="page-top">
        <h1>How it works</h1>
        <p className="manual-lead">Write on the calculator, give every question a price, try a few orders and put the result on your website. This page covers the details, and nearly everything on it can be tried out.</p>
        <nav className="roll" aria-label="On this page">
          <ul className="roll-paper torn">
            {Object.entries(parts).map(([id, title]) => (
              <li key={id}>
                <a href={`#${id}`}>{title}</a>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      <Part id="steps">
        <Words id="steps">
          <p>The editor is the calculator itself. There is no form to fill in first and no preview to switch to.</p>
        </Words>
        <ol className="manual-steps">
          {steps.map(([title, text]) => (
            <li key={title}>
              <h3>{title}</h3>
              <p>{text}</p>
            </li>
          ))}
        </ol>
      </Part>

      <Part id="kinds">
        <Words id="kinds">
          <p>Each kind suits a different sort of answer: a number, a yes, one of several things, or a day.</p>
          <p>If another kind turns out to fit better, change it. The question keeps its name and as much of its price as the new kind can use.</p>
        </Words>
        <Kinds />
      </Part>

      <Part id="prices">
        <Words id="prices">
          <dl className="manual-list">
            {prices.map(([title, text]) => (
              <div key={title}>
                <dt>{title}</dt>
                <dd>{text}</dd>
              </div>
            ))}
          </dl>
        </Words>
        <Volume />
      </Part>

      <Part id="formulas" wide>
        <Words id="formulas">
          <p>Every question has a short name, and a formula counts with those names. These are all the functions there are, at work on three answers that you can change.</p>
          <p>Besides them there are plus, minus, times and divided by, brackets, and a percent sign for shares. Comparisons are joined with “and”, “or” and “not”.</p>
        </Words>
        <Bench />
      </Part>

      <Part id="conditions">
        <Words id="conditions">
          <p>Any question can depend on other answers. While it waits, visitors do not see it, and it costs nothing.</p>
          <p>Formulas can still use it. A number counts as 0 then, and a switch as off. A comparison with a choice or a date that is not asked is never true, “is not” included.</p>
          <p>In the editor you pick conditions from menus. Behind each one is a formula like these, and you can write it yourself as well.</p>
        </Words>
        <Waits />
      </Part>

      <Part id="total">
        <Words id="total">
          <p>Every estimate is added up in the same order. This one has everything on it that an estimate can have.</p>
        </Words>
        <Sums />
      </Part>

      <Part id="looks">
        <Words id="looks">
          <p>With the look “Like the page”, the calculator takes the typeface, the text size, the text colour, the background and the colour of the links from around it. When your page turns dark, it follows.</p>
          <p>Three settings in your own stylesheet have the last word. A colour that would be hard to see is adjusted a little.</p>
          <p>The five other looks bring their own colours and stand on a surface of their own.</p>
        </Words>
        <Dress />
      </Part>

      <Part id="website">
        <Words id="website">
          <p>Whatever you choose, the calculator works on its own afterwards. It needs neither this website nor an account, and it shows no advertising for either.</p>
        </Words>
        <dl className="manual-list" data-large="">
          {ways.map(([title, text]) => (
            <div key={title}>
              <dt>{title}</dt>
              <dd>{text}</dd>
            </div>
          ))}
        </dl>
      </Part>

      <Part id="requests">
        <Words id="requests">
          <p>With requests switched on, visitors get a button that brings their estimate to you.</p>
          <p>By mail, their own mail program opens with every line written out, and they send it themselves.</p>
          <p>With a form, the fields listed here go to an https address of yours, for example a form service. Its answer opens in a new tab.</p>
        </Words>
        <dl className="manual-fields">
          {fields.map(([name, text]) => (
            <div key={name}>
              <dt translate="no">{name}</dt>
              <dd>{text}</dd>
            </div>
          ))}
        </dl>
      </Part>

      <Part id="files">
        <Words id="files">
          <p>Every project stays in this browser until you delete it. A project file takes it to another device, or keeps a copy in a safe place.</p>
          <p>Nothing has to be saved by hand, and everything in the editor can be undone.</p>
          <p>The estimate in the editor can go on to a spreadsheet or an invoice. “Save as CSV” writes one row for every line, with its quantity, its price and its tax. Together the rows come to exactly the same total.</p>
          <a className="key" data-tone="action" data-size="large" href="/editor/">
            Open editor
          </a>
        </Words>
        <KeyTable />
      </Part>
    </article>
  );
}
