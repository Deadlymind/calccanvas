"use client";
import { Menu, Moon, Sun } from "lucide-react";
import { usePathname } from "next/navigation";
import { ThemeProvider, useTheme } from "next-themes";
import { type ReactNode, useEffect, useRef } from "react";
import { DesignSwitch } from "@/design/DesignSwitch";
import { Kit, LoadoutButton } from "@/kit";
import { LanguageMenu } from "./language";
import { site } from "./meta";

const pages = [
  { href: "/editor/", title: "Editor" },
  { href: "/guide/", title: "How it works" },
  { href: "/faq/", title: "FAQ" },
  { href: "/privacy/", title: "Privacy" },
] as const;

function Links() {
  const here = usePathname().replace(/\/?$/, "/");
  return pages.map(({ href, title }) => (
    <a key={href} href={href} aria-current={here === href ? "page" : undefined}>
      {title}
    </a>
  ));
}

function ThemeButton() {
  const { resolvedTheme, setTheme } = useTheme();
  return (
    <button type="button" className="icon-button" aria-label="Toggle theme" title="Toggle theme" onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}>
      <Sun size={20} aria-hidden="true" className="only-dark" />
      <Moon size={20} aria-hidden="true" className="only-light" />
    </button>
  );
}

/** The pages on a small screen: a sheet that hangs from the button. */
function PageMenu() {
  const menu = useRef<HTMLElement>(null);
  const here = usePathname();
  // biome-ignore lint/correctness/useExhaustiveDependencies: closes when the page changes
  useEffect(() => {
    if (menu.current?.matches(":popover-open")) menu.current.hidePopover();
  }, [here]);
  return (
    <>
      <button type="button" className="icon-button page-menu-button" aria-label="Menu" popoverTarget="page-menu">
        <Menu size={22} aria-hidden="true" />
      </button>
      <nav ref={menu} id="page-menu" popover="auto" className="page-menu" aria-label="Pages">
        <Links />
        <DesignSwitch here="new" row />
      </nav>
    </>
  );
}

function Frame({ children }: { children: ReactNode }) {
  const editing = usePathname().startsWith("/editor");
  return (
    <>
      <a href="#content" className="skip">
        Skip to the content
      </a>
      <header className="top" data-editing={editing || undefined}>
        <a href="/" className="brand" translate="no">
          <img src="/kit/icons/calccanvas.svg" alt="" width={36} height={36} />
          {site.name}
        </a>
        <nav className="top-pages" aria-label="Main">
          <Links />
        </nav>
        <div className="top-tools">
          <DesignSwitch here="new" />
          <LanguageMenu />
          <ThemeButton />
          <PageMenu />
          <LoadoutButton />
        </div>
      </header>
      <main id="content" tabIndex={-1}>
        {children}
      </main>
      <footer className="bottom">
        <p>Files stay on your device</p>
        <nav aria-label="More">
          <a href="/privacy/">Privacy</a>
          <a href="/faq/">FAQ</a>
          <a href={site.source} target="_blank" rel="noreferrer">
            View source
          </a>
          <a href="https://deadlymind.com/en/loadout" target="_blank" rel="noreferrer" translate="no">
            Loadout
          </a>
        </nav>
      </footer>
      <Kit app="calccanvas" pages={[{ href: "/", title: "Home" }, ...pages]} />
    </>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider attribute="class" defaultTheme="system" disableTransitionOnChange>
      <Frame>{children}</Frame>
    </ThemeProvider>
  );
}
