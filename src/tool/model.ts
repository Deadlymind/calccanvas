import { html, payload } from "./files";
export type Item = {
  name: string;
  kind: "slider" | "toggle" | "select";
  min: number;
  max: number;
  amount: number;
  rate: number;
  choices: { name: string; price: number }[];
};
export type Config = {
  title: string;
  intro: string;
  currency: string;
  color: string;
  fee: number;
  discount: number;
  threshold: number;
  tax: number;
  items: Item[];
  footer: string;
};
export const moneyCodes = [
  "USD",
  "EUR",
  "GBP",
  "CAD",
  "AUD",
  "INR",
  "JPY",
  "NGN",
  "AED",
  "SAR",
  "BRL",
  "CHF",
  "MXN",
  "ZAR",
  "TND",
  "TRY",
  "MAD",
  "SEK",
  "PHP",
  "CNY",
  "IDR",
  "PKR",
  "NZD",
  "KRW",
  "PLN",
  "SGD",
  "KES",
  "EGP",
  "ILS",
  "NOK",
  "DKK",
  "QAR",
];
export const make = (
  name = "New item",
  kind: Item["kind"] = "slider",
  rate = 15,
  amount = 1,
  max = 10,
  min = 0,
): Item => ({
  name,
  kind,
  min,
  max,
  rate,
  amount,
  choices: [
    { name: "Standard", price: 0 },
    { name: "Premium", price: 150 },
  ],
});
export const templates: Record<string, Config> = {
  Photography: {
    title: "Plan your shoot",
    intro: "Build your own photo package.",
    currency: "USD",
    color: "#904b32",
    fee: 180,
    discount: 10,
    threshold: 1200,
    tax: 0,
    items: [
      make("Hours of coverage", "slider", 125, 4, 12, 1),
      make("Retouched photos", "slider", 12, 15, 60),
      {
        ...make("Delivery", "select", 0, 0),
        choices: [
          { name: "Online gallery", price: 0 },
          { name: "Linen album", price: 250 },
          { name: "Box of prints", price: 145 },
        ],
      },
      make("48-hour turnaround", "toggle", 120, 0),
    ],
    footer: "Includes a planning call and an online gallery.",
  },
  Website: {
    title: "Website estimator",
    intro: "Custom development for your business.",
    currency: "EUR",
    color: "#4d55c3",
    fee: 600,
    discount: 0,
    threshold: 0,
    tax: 0,
    items: [
      make("Pages", "slider", 130, 5, 30, 1),
      make("Content management", "toggle", 360, 1),
      make("E-commerce", "toggle", 1300, 0),
      make("Training hours", "slider", 45, 2, 10),
    ],
    footer: "Estimated one-time project total. Hosting is separate.",
  },
  Event: {
    title: "Dinner at the terrace",
    intro: "A seasonal menu for your guests.",
    currency: "GBP",
    color: "#236856",
    fee: 100,
    discount: 5,
    threshold: 2000,
    tax: 0,
    items: [
      make("Guests", "slider", 45, 25, 150, 5),
      make("Live music", "toggle", 250, 0),
      make("Flower arrangements", "slider", 35, 4, 20),
    ],
    footer: "Venue hire is included.",
  },
};
export function check(input: unknown): Config {
  const c = input as Config;
  const valid = (n: number) => Number.isFinite(n) && n >= 0 && n <= 1000000000;
  const text = (v: unknown) => typeof v === "string" && v.length < 5000;
  if (
    !c ||
    ![c.title, c.intro, c.footer].every(text) ||
    !moneyCodes.includes(c.currency) ||
    !/^#[\da-f]{6}$/i.test(c.color) ||
    ![c.fee, c.discount, c.threshold, c.tax].every(valid) ||
    Math.max(c.tax, c.discount) > 100 ||
    !Array.isArray(c.items) ||
    !c.items.length ||
    c.items.length > 25
  )
    throw Error(
      "Check the title, currency and prices. Use percentages between 0 and 100.",
    );
  for (const i of c.items) {
    if (
      !text(i.name) ||
      !["toggle", "select", "slider"].includes(i.kind) ||
      ![i.min, i.max, i.rate, i.amount].every(valid) ||
      !Array.isArray(i.choices) ||
      !i.choices.length ||
      i.choices.length > 20 ||
      i.choices.some((o) => !text(o.name) || !valid(o.price))
    )
      throw Error("Review the item prices and choices.");
    if (
      i.kind === "slider" &&
      (![i.min, i.max, i.amount].every(Number.isSafeInteger) ||
        i.min >= i.max ||
        i.amount < i.min ||
        i.amount > i.max ||
        i.max > 1000000)
    )
      throw Error(
        "Use whole numbers up to 1,000,000. Set the starting value between the minimum and maximum.",
      );
    if (
      i.kind === "select" &&
      !(Number.isInteger(i.amount) && i.amount < i.choices.length)
    )
      throw Error("Choose a starting option.");
    if (i.kind === "toggle" && ![0, 1].includes(i.amount))
      throw Error("Choose whether the extra is included.");
  }
  return c;
}
export function widget(c: Config) {
  check(c);
  const fmt = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: c.currency,
  });
  const money = (v: number) => fmt.format(v);
  const rows = c.items
    .map((i, n) => {
      const key = "field" + n;
      const control =
        i.kind === "slider"
          ? `<div class="qty"><input type="range" id="${key}" min="${i.min}" max="${i.max}" value="${i.amount}"><input aria-label="${html(i.name)} quantity" type="number" id="q${n}" min="${i.min}" max="${i.max}" value="${i.amount}"></div>`
          : i.kind === "toggle"
            ? `<input id="${key}" type="checkbox" ${i.amount ? "checked" : ""}>`
            : `<select id="${key}">${i.choices.map((o, k) => `<option value="${o.price}" ${i.amount === k ? "selected" : ""}>${html(o.name)} · ${money(o.price)}</option>`).join("")}</select>`;
      return `<section class="${i.kind}"><label for="${key}">${html(i.name)}</label><strong id="sum${n}"></strong>${control}</section>`;
    })
    .join("");
  return `<!doctype html><html lang="en"><head><title>${html(c.title)}</title><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
 <style>
 *{box-sizing:border-box}body{margin:0;background:#fff;font:15px/1.45 system-ui;color:#252526;--c:${c.color};accent-color:var(--c);overflow-wrap:anywhere}
 main{max-width:680px;margin:auto;padding:clamp(18px,5vw,34px)}
 header{border-top:5px solid var(--c);padding:16px 0}
 h1{font:500 clamp(27px,7vw,42px)/1.12 Georgia,serif;letter-spacing:-.035em;margin:0}
 p{margin:8px 0;color:#69696c;font-size:14px}section{border-top:1px solid #e8e6e5;display:grid;grid-template-columns:1fr auto;gap:11px;padding:16px 0;align-items:center}
 label{font-weight:550;cursor:pointer}strong{font-variant-numeric:tabular-nums;font-weight:600}
 .qty,select{grid-column:1/-1;display:flex;align-items:center;gap:18px;width:100%}
 input,select{min-width:0;font:inherit;color:inherit;border-radius:9px;border:1px solid #d6d5d5;background:white;padding:7px}
 input[type=range]{flex:1;padding:0;height:25px;cursor:pointer}
 input[type=number]{width:76px;text-align:center}input[type=checkbox]{width:20px;height:20px;cursor:pointer}.toggle{grid-template-columns:auto 1fr auto}.toggle input{grid-area:1/1}
 footer{padding:19px;margin:10px 0 16px;background:color-mix(in srgb,var(--c) 9%,white);border-radius:14px}
 footer div{display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;margin:4px 0;font-size:14px}
 .total{padding-top:14px;border-top:1px dashed #28262245;font-size:16px;align-items:center;margin-top:12px}
 output{font-size:clamp(21px,5vw,30px);letter-spacing:-.04em;font-weight:650}
 button{border:0;background:none;color:#545459;font:inherit;text-decoration:underline;cursor:pointer;margin-right:12px;padding:0;font-size:13px}
 @media print{button{display:none}section{break-inside:avoid}}
 </style></head>
 <body><main><form><header><h1>${html(c.title)}</h1><p>${html(c.intro)}</p></header>${rows}
 <footer>${c.fee ? "<div>Base fee <b>" + money(c.fee) + "</b></div>" : ""}
 ${c.discount ? "<div>Discount · " + c.discount + "% from " + money(c.threshold) + ' <b id="discount"></b></div>' : ""}
 ${c.tax ? "<div>Tax · " + c.tax + '% <b id="tax"></b></div>' : ""}
 <div class="total">Estimated total <output aria-live="polite" id="total"></output></div></footer>
 <p>${html(c.footer)}</p><button type="reset">Reset</button><button type="button" id="print">Print estimate</button></form></main>
 <script>
 const byId=id=>document.getElementById(id),form=document.querySelector('form'),prices=${payload(c.items.map((i) => i.rate))};
 const money=new Intl.NumberFormat('en-US',{currency:'${c.currency}',style:'currency'}),factor=10**money.resolvedOptions().maximumFractionDigits;
 const round=n=>Math.round((n+Number.EPSILON)*factor)/factor;
 function refresh(e){
 let base=round(${c.fee});
 prices.forEach((rate,i)=>{
 const control=byId('field'+i),box=byId('q'+i);
 if(box){if(e&&e.target===box)control.value=box.value||control.min;else box.value=control.value}
 const raw=control.tagName==='SELECT'?+control.value:(control.type==='checkbox'?Number(control.checked):+control.value)*rate;
 const amount=round(raw);base=round(base+amount);byId('sum'+i).textContent=money.format(amount)
 });
 const cut=base>=${c.threshold}?round(base*${c.discount}/100):0,tax=round((base-cut)*${c.tax}/100);
 if(byId('discount'))byId('discount').textContent='−'+money.format(cut);if(byId('tax'))byId('tax').textContent=money.format(tax);
 byId('total').textContent=money.format(round(base-cut+tax));
 }
 form.addEventListener('input',refresh);form.addEventListener('change',()=>refresh());form.addEventListener('reset',()=>setTimeout(refresh,0));form.onsubmit=e=>e.preventDefault();byId('print').onclick=()=>window.print();refresh()
 </script></body></html>`;
}
export function embed(c: Config) {
  return `<iframe title="${html(c.title)}" sandbox="allow-scripts allow-modals" style="width:100%;border:0;height:${450 + c.items.length * 100}px" srcdoc="${html(widget(c))}"></iframe>`;
}
