"use client";
import { type KeyboardEvent, useRef, useState } from "react";
import { t } from "@/i18n";
import { useLocale } from "@/use-locale";
import { Calculator } from "@/widget/Calculator";
import { night, plain, play } from "./fonts";
import { useShop } from "./shop";
import "./sites.css";

/** Three made-up castle hires with very different taste. */
const shops = [
  { id: "plain", name: "Bounce & Sons", font: plain.className, title: "Castles for hire, folded with care", text: "Two brothers, one van and a very long hose. We have been inflating castles for so long that our lungs are named after us." },
  { id: "night", name: "After Dark Inflatables", font: night.className, title: "Your knees are over eighteen", text: "The castle arrives at nine in the evening. So does the fog machine. Please leave your shoes and your job title at the door." },
  { id: "play", name: "Wobbly Towers", font: play.className, title: "Boing!", text: "Our castles are wobbly on purpose. The dragon is friendly, the pirates have washed their hands, and there is popcorn." },
] as const;

function Scenery({ id }: { id: (typeof shops)[number]["id"] }) {
  if (id === "plain")
    return (
      <svg viewBox="0 0 420 150" aria-hidden="true" className="scenery">
        <path d="M0 14q105 46 210 0q105 46 210 0" fill="none" stroke="#1d3a5f" strokeWidth="2.5" />
        {[20, 76, 132, 192, 240, 296, 352].map((x, index) => (
          <path key={x} d={`M${x} ${[25, 34, 35, 24, 28, 36, 32][index]}h36l-18 40z`} fill={["#0b5fa5", "#dce9f5", "#e0a100"][index % 3]} />
        ))}
      </svg>
    );
  if (id === "night")
    return (
      <svg viewBox="0 0 420 150" aria-hidden="true" className="scenery">
        <circle cx="330" cy="58" r="40" fill="#c8f04b" />
        <path d="M40 150V84h14V70h14v14h14V70h14v14h14v18h60V84h14V70h14v14h14V70h14v14h14v66z" fill="#050908" />
        <path d="M104 150v-26a24 24 0 0 1 48 0v26z" fill="#c8f04b" opacity=".85" />
        <path d="M0 149h420" stroke="#c8f04b" strokeWidth="2" />
        {[
          [250, 24],
          [286, 116],
          [392, 22],
          [398, 112],
          [214, 60],
        ].map(([x, y]) => (
          <path key={x} d={`M${x} ${y - 6}l2 4 4 2-4 2-2 4-2-4-4-2 4-2z`} fill="#eef5ef" />
        ))}
      </svg>
    );
  return (
    <svg viewBox="0 0 420 150" aria-hidden="true" className="scenery">
      <circle cx="352" cy="52" r="34" fill="#ff6f3c" />
      <path d="M352 4v-4M352 104v12M304 52h-12M400 52h12M318 18l-8-8M386 18l8-8M318 86l-8 8M386 86l8 8" stroke="#ff6f3c" strokeWidth="7" strokeLinecap="round" />
      <path d="M36 96c-22 0-24-30-4-33 2-24 38-28 46-8 20-10 40 8 32 24 16 2 14 17 2 17z" fill="#fff" />
      <path d="M176 66c-14 0-16-20-3-22 2-16 25-18 30-5 13-6 26 5 21 16 10 1 9 11 1 11z" fill="#fff" />
      <path d="M0 150c40-34 90-34 140-12 60 26 100-26 170-16 50 6 80 16 110 10v18z" fill="#2fb573" />
    </svg>
  );
}

export function Sites() {
  useLocale();
  const { config, answers, setAnswers } = useShop();
  const [open, setOpen] = useState(0);
  const tabs = useRef<HTMLDivElement>(null);
  const shop = shops[open];
  const turn = (event: KeyboardEvent) => {
    const forward = document.documentElement.dir === "rtl" ? "ArrowLeft" : "ArrowRight";
    const next = event.key === "Home" ? 0 : event.key === "End" ? shops.length - 1 : event.key === forward ? (open + 1) % shops.length : /^Arrow(Left|Right)$/.test(event.key) ? (open + shops.length - 1) % shops.length : -1;
    if (next < 0) return;
    event.preventDefault();
    setOpen(next);
    tabs.current?.querySelectorAll("button")[next].focus();
  };
  return (
    <section className="street">
      <div className="wide">
        <div className="street-words">
          <h2>It dresses like the page it is on</h2>
          <p>Paste the calculator into a website and it takes over the typeface, the text colour and the colour of the links. This is the one from the till, with your prices, in three shops that would never share a stand at a trade fair.</p>
        </div>
        <div ref={tabs} role="tablist" aria-label={t("Websites")} className="signs" data-user-content="">
          {shops.map(({ id, name, font }, index) => (
            <button key={id} type="button" role="tab" id={`sign-${id}`} aria-selected={index === open} aria-controls="shop-window" tabIndex={index === open ? 0 : -1} className={`shop-sign ${font}`} data-shop={id} translate="no" onClick={() => setOpen(index)} onKeyDown={turn}>
              {name}
            </button>
          ))}
        </div>
        <div className="shopfront" data-shop={shop.id}>
          <div className="awning" aria-hidden="true" />
          <div role="tabpanel" id="shop-window" aria-labelledby={`sign-${shop.id}`} className={`site ${shop.font}`} data-shop={shop.id}>
            <div className="site-top" key={shop.id}>
              <div data-user-content="">
                <p className="site-name" translate="no">
                  {shop.name}
                </p>
                <h3>{t(shop.title)}</h3>
                <p>{t(shop.text)}</p>
              </div>
              <Scenery id={shop.id} />
            </div>
            <Calculator config={config} answers={answers} onAnswers={setAnswers} place={shop.id} className="site-calculator" />
            <p className="site-link">
              <a href="/guide/#looks">What the calculator takes over from a page</a>
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
