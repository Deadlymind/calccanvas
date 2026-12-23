import { metaOf } from "../meta";
import "@/ui/roll.css";
import "../article.css";

export const metadata = metaOf("/faq/", "FAQ", "How the calculator gets onto your website, where requests go, what it can work out and what it costs.");

const questions = [
  ["How do I put the calculator on my website?", "Choose “Embed” in the editor and paste the code into an HTML block of your page. It carries everything it needs, so your website loads nothing from anywhere else. You can also download it as a page of its own."],
  ["Does it collect payments?", "No. It calculates an estimate in the browser. Visitors can change options without sending a payment."],
  ["Can an estimate become an invoice?", "Yes. The editor saves the estimate you see as a CSV table, with one row for every line and its tax beside it. Spreadsheets and invoice programs can open it, and the rows come to exactly the same total."],
  ["Where do requests go?", "Straight to you. Either the visitor’s mail program opens with the estimate written out, or a form sends it to the address you entered. Nothing passes through CalcCanvas."],
  ["Which prices can it work out?", "Prices for each piece or option, volume prices, and formulas of your own. On top of that a minimum order, a discount, tax and a deposit."],
  ["Can a question depend on another answer?", "Yes. Any question can appear only when an earlier answer fits, and while it is hidden it costs nothing."],
  ["Why is the total never a penny off?", "Amounts are kept as exact fractions, not as rounded decimals. Each line of the estimate is rounded once, halves away from zero, the way it is done on an invoice."],
  ["How do I keep my work?", "The editor keeps your projects in this browser as you go. Save a project file to move to another device or to have a copy."],
  ["Can I open a project from the classic design?", "Yes. Save it there, then open the .json file in this editor. Items, prices, tax and deposit are carried over as they were. The classic design cannot open files from this one."],
  ["What does it cost?", "Nothing. There is no account and no advertising, exported calculators show no branding, and the source is open."],
] as const;

/** What the last answer looks like as a receipt. */
const free = ["Editor", "Formulas", "Embed code", "Download HTML"] as const;

export default function Page() {
  const data = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: questions.map(([name, text]) => ({ "@type": "Question", name, acceptedAnswer: { "@type": "Answer", text } })),
  };
  return (
    <article className="wide article">
      <div className="page-top">
        <h1>Questions from the other side of the counter</h1>
        <section className="roll" aria-label="What does it cost?">
          <div className="roll-paper torn" data-receipt="">
            <p className="roll-name">CalcCanvas itself</p>
            <p className="roll-note">Free, without an account, and the source is open</p>
            <ul className="roll-lines">
              {free.map((name) => (
                <li key={name}>
                  <span>{name}</span>
                  <span translate="no">£0.00</span>
                </li>
              ))}
            </ul>
            <p className="roll-total">
              <span>Estimated total</span>
              <strong translate="no">£0.00</strong>
            </p>
          </div>
        </section>
      </div>
      <div className="questions-list">
        {questions.map(([question, answer]) => (
          <div key={question}>
            <h2>{question}</h2>
            <p>{answer}</p>
          </div>
        ))}
      </div>
      {/* biome-ignore lint/security/noDangerouslySetInnerHtml: fixed texts of this page */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replaceAll("<", "\\u003c") }} />
    </article>
  );
}
