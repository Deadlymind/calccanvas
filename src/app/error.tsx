"use client";
import { Display } from "@/ui/Display";
import "./article.css";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <article className="wide article lost">
      <Display label="Till stopped" total="E" />
      <h1>Something went wrong on this page</h1>
      <p className="article-lead">Your projects are safe in this browser. Try again, and if it happens a second time, reload the page.</p>
      <button type="button" className="key" data-tone="action" data-size="large" onClick={reset}>
        Try again
      </button>
    </article>
  );
}
