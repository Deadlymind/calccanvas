import type { Metadata, Viewport } from "next";
import { Lexend } from "next/font/google";
import type { ReactNode } from "react";
import { DesignArrives } from "@/design/arrive";
import { Arrive } from "@/kit/Arrive";
import { LanguageRuntime } from "./language";
import { metaOf, site } from "./meta";
import { Shell } from "./shell";
import "./globals.css";

const lexend = Lexend({ subsets: ["latin"], display: "swap", variable: "--font-lexend" });

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  ...metaOf("/"),
  applicationName: site.name,
  icons: { icon: [{ url: "/icon.svg", type: "image/svg+xml", sizes: "any" }], apple: "/icons/apple.png" },
};
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#e6e3f2" },
    { media: "(prefers-color-scheme: dark)", color: "#16122e" },
  ],
};

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={lexend.variable} suppressHydrationWarning>
      <head>
        <DesignArrives here="new" />
      </head>
      <body>
        <Arrive />
        <Shell>{children}</Shell>
        <LanguageRuntime />
      </body>
    </html>
  );
}
