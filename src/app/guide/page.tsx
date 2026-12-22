import { metaOf } from "../meta";
import "../article.css";

export const metadata = metaOf("/guide/", "How it works", "Questions, prices, formulas and the ways to put a calculator on your website.");
export default function Page() {
  return (
    <article className="wide article">
      <h1>How it works</h1>
      <h2 id="looks">What the calculator takes over from a page</h2>
    </article>
  );
}
