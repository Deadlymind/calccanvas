import { metaOf } from "../meta";
import { ClearWork } from "./ClearWork";
import "../article.css";

export const metadata = metaOf("/privacy/", "Privacy", "Your price lists stay on your device. What this browser keeps, what an exported calculator sends, and how to delete it.");

export default function Page() {
  return (
    <article className="wide article">
      <h1>Your prices are your business</h1>
      <p className="article-lead">CalcCanvas works in this tab. There is no account, no server that sees your work, and no tracking.</p>
      <div className="keeping">
        <section>
          <h2>What this browser keeps</h2>
          <div>
            <p>Your projects, the language and the light or dark theme are stored in this browser, so that you find them again. They are not sent anywhere. Other people who use this browser profile can open them.</p>
            <ClearWork />
          </div>
        </section>
        <section>
          <h2>What an exported calculator does</h2>
          <div>
            <p>It works out prices on the visitor’s device. It sets no cookies, loads nothing and reports nothing back.</p>
            <p>If you switch on requests, the visitor’s message goes to the mail or form address you entered, and only when they send it.</p>
          </div>
        </section>
        <section>
          <h2>What the files contain</h2>
          <p>Project files and exported calculators contain your texts, prices and pictures in plain view. Anyone who opens the page can read the formulas, so leave out what customers should not see.</p>
        </section>
      </div>
    </article>
  );
}
