import type { Metadata } from "next";

export const site = {
  name: "CalcCanvas",
  url: "https://calccanvas.deadlymind.com",
  headline: "Build a price calculator for your website",
  description: "Set the options and prices, test a few quotes and download the finished widget.",
  source: "https://github.com/Deadlymind/calccanvas",
} as const;

const card = { url: "/social/en.png", width: 1200, height: 630, alt: `${site.name}: ${site.headline}` };

/** Title, description and card of one page. */
export function metaOf(path: string, title?: string, description: string = site.description): Metadata {
  const full = title ? `${title} | ${site.name}` : `${site.name} — ${site.headline}`;
  return {
    title: full,
    description,
    alternates: { canonical: path },
    openGraph: { title: full, description, url: path, type: "website", siteName: site.name, images: [card] },
    twitter: { card: "summary_large_image", title: full, description, images: [card] },
  };
}
