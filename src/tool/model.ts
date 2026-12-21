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
  locale?: string;
  color: string;
  fee: number;
  discount: number;
  threshold: number;
  tax: number;
  deposit?: number;
  items: Item[];
  footer: string;
};
export const locales = [
  "en-US", "en-GB", "en-IN", "fr-FR", "de-DE", "es-ES", "pt-BR",
  "it-IT", "nl-NL", "ja-JP", "zh-CN", "ar-EG",
];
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
    (c.locale !== undefined && !locales.includes(c.locale)) ||
    typeof c.color !== "string" ||
    !/^#[\da-f]{6}$/i.test(c.color) ||
    ![c.fee, c.discount, c.threshold, c.tax].every(valid) ||
    (c.deposit !== undefined && (!valid(c.deposit) || c.deposit > 100)) ||
    Math.max(c.tax, c.discount) > 100 ||
    !Array.isArray(c.items) ||
    !c.items.length ||
    c.items.length > 25
  )
    throw Error(
      "Check the title, currency and prices. Use percentages between 0 and 100.",
    );
  if (!c.title.trim()) throw Error("Add a widget title in Style.");
  for (const [index, i] of c.items.entries()) {
    if (
      !i ||
      !text(i.name) ||
      !i.name.trim() ||
      !["toggle", "select", "slider"].includes(i.kind) ||
      ![i.min, i.max, i.rate, i.amount].every(valid) ||
      !Array.isArray(i.choices) ||
      !i.choices.length ||
      i.choices.length > 20 ||
      i.choices.some((o) => !o || !text(o.name) || (i.kind === "select" && !o.name.trim()) || !valid(o.price))
    )
      throw Error(`Check the labels and prices for item ${index + 1}.`);
    if (
      i.kind === "slider" &&
      (![i.min, i.max, i.amount].every(Number.isSafeInteger) ||
        i.min >= i.max ||
        i.amount < i.min ||
        i.amount > i.max ||
        i.max > 1000000)
    )
      throw Error(
        `Item ${index + 1} needs a minimum below its maximum. Use whole numbers up to 1,000,000 and a starting value within that range.`,
      );
    if (
      i.kind === "select" &&
      !(Number.isInteger(i.amount) && i.amount < i.choices.length)
    )
      throw Error("Choose a starting option.");
    if (i.kind === "toggle" && ![0, 1].includes(i.amount))
      throw Error("Choose whether the extra is included.");
  }
  if (new TextEncoder().encode(JSON.stringify(c)).byteLength > 1_000_000)
    throw Error("Shorten the calculator text to keep the project under 1 MB.");
  return c;
}
export function widget(c: Config) {
  check(c);
  const fmt = new Intl.NumberFormat(c.locale ?? "en-US", {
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
      return `<section class="${i.kind}"><label for="${key}">${html(i.name)}</label><strong id="sum${n}"></strong>${control}<span class="print-only" id="detail${n}"></span></section>`;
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
  .print-only{display:none}p{white-space:pre-line}
 button{padding:10px 0}textarea{width:100%;font:inherit}
 @media print{button,input,select,.qty,#manual{display:none}section,footer{break-inside:avoid}.print-only{display:block;grid-column:1/-1}.toggle{grid-template-columns:1fr auto}}
 </style></head>
 <body><main><form><header><h1>${html(c.title)}</h1><p>${html(c.intro)}</p></header>${rows}
 <footer>${c.fee ? "<div>Base fee <b>" + money(c.fee) + "</b></div>" : ""}
 <div id="subtotalRow" style="display:none">Subtotal <b id="subtotal"></b></div>
 ${c.discount ? "<div>Discount · " + c.discount + "% from " + money(c.threshold) + ' <b id="discount"></b></div>' : ""}
 ${c.tax ? "<div>Tax · " + c.tax + '% <b id="tax"></b></div>' : ""}
 <div class="total">Estimated total <output aria-live="polite" id="total"></output></div> ${c.deposit ? '<div>Deposit · ' + c.deposit + '% <b id="deposit"></b></div><div>Remaining balance <b id="balance"></b></div>' : ""}
 </footer>
 <p>${html(c.footer)}</p><button type="reset">Reset</button><button type="button" id="print">Print estimate</button><button type="button" id="copy">Copy estimate</button>
 <div id="manual" hidden><label>Copy the estimate below<textarea readonly rows="6" id="summary"></textarea></label></div></form></main>
 <script>
 const byId=id=>document.getElementById(id),form=document.querySelector('form'),prices=${payload(c.items.map((i) => i.rate))};
 const money=new Intl.NumberFormat('${c.locale ?? "en-US"}',{currency:'${c.currency}',style:'currency'}),digits=money.resolvedOptions().maximumFractionDigits;
 const unitPrice=new Intl.NumberFormat('${c.locale ?? "en-US"}',{currency:'${c.currency}',style:'currency',maximumFractionDigits:20});
 // Scale decimal strings before rounding to avoid binary half-cent errors.
 function rounded(value, multiplier=1n, places=digits) {
   const [mantissa, exponent='0']=String(value).split('e'), [whole,fraction='']=mantissa.split('.');
   const shift=places+Number(exponent)-fraction.length;
   const scaled=BigInt(whole+fraction)*multiplier;
   if(shift>=0)return scaled*10n**BigInt(shift);
   const divisor=10n**BigInt(-shift);
   return (scaled+divisor/2n)/divisor;
 }
 function format(amount) {
   const raw=String(amount).padStart(digits+1,'0');
   return money.format(digits ? raw.slice(0,-digits)+'.'+raw.slice(-digits) : raw);
 }
 const setAmount=(id,value)=>byId(id).textContent=format(value);
 function refresh(e){
 let base=rounded(${c.fee});
 byId('manual').hidden=true;byId('copy').textContent='Copy estimate';
 prices.forEach((rate,i)=>{
 const control=byId('field'+i),box=byId('q'+i);
 if(box){if(e&&e.target===box)control.value=box.value||control.min;else box.value=control.value}
 const select=control.tagName==='SELECT';
 const quantity=control.type==='checkbox'?Number(control.checked):+control.value;
 const amount=select?rounded(control.value):rounded(rate,BigInt(quantity));
 byId('detail'+i).textContent=select?control.selectedOptions[0].textContent:box?quantity+' × '+unitPrice.format(rate):(quantity?'Included':'Not selected');
 base+=amount;setAmount('sum'+i,amount)
 });
 const cut=base>=rounded(${c.threshold})?rounded(${c.discount},base,-2):0n,tax=rounded(${c.tax},base-cut,-2);
 const total=base-cut+tax,deposit=rounded(${c.deposit ?? 0},total,-2);
 byId('subtotalRow').style.display=cut||tax?'flex':'none';
 byId('subtotal').textContent=cut||tax?format(base):'';
 if(byId('discount'))byId('discount').textContent=(cut?'−':'')+format(cut);
 if(byId('tax'))setAmount('tax',tax);
 if(byId('deposit')){setAmount('deposit',deposit);setAmount('balance',total-deposit)}
 setAmount('total',total);
 }
 byId('copy').onclick=async()=>{
 const lines=[form.querySelector('h1').textContent];
 form.querySelectorAll('section').forEach((row,i)=>lines.push(row.querySelector('label').textContent+' · '+byId('detail'+i).textContent+' — '+byId('sum'+i).textContent));
 form.querySelectorAll('footer div').forEach(row=>{if(row.style.display!=='none')lines.push(row.textContent)});
 lines.push(form.querySelector('footer+p').textContent);
 const summary=lines.join('\\n');
 try{if(!navigator.clipboard || window.parent!==window)throw Error();await navigator.clipboard.writeText(summary);byId('copy').textContent='Copied'}
 catch{byId('manual').hidden=false;byId('summary').value=summary;byId('summary').select()}
 };
 form.addEventListener('focusout',e=>{if(e.target.type==='number')refresh()});
 form.addEventListener('input',refresh);form.addEventListener('change',()=>refresh());form.addEventListener('reset',()=>setTimeout(refresh,0));form.onsubmit=e=>e.preventDefault();byId('print').onclick=()=>window.print();refresh()
 </script></body></html>`;
}
export function embed(c: Config) {
  return `<iframe title="${html(c.title)}" sandbox="allow-scripts allow-modals" style="width:100%;border:0;height:${450 + c.items.length * 100}px" srcdoc="${html(widget(c))}"></iframe>`;
}
