import { Display } from "@/ui/Display";
import "./article.css";

export const metadata = { title: { absolute: "Page not found | CalcCanvas" }, robots: { index: false } };

export default function NotFound() {
  return (
    <article className="wide article lost">
      <Display label="No sale" total="404" />
      <h1>This page is not on the price list</h1>
      <div className="lost-links">
        <a href="/editor/" className="key" data-tone="action" data-size="large">
          Open editor
        </a>
        <a href="/" className="key" data-size="large">
          Home
        </a>
      </div>
    </article>
  );
}
