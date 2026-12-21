import { runInNewContext } from "node:vm";
import { expect, it } from "vitest";
import { templates, widget, embed, check, type Config, make } from "./model";
it("emits complete standalone calculators and embeds", () => {
  for (const c of Object.values(templates)) {
    expect(widget(c)).toContain('id="total"');
    expect(embed(c)).toContain('srcdoc="&lt;!doctype');
  }
});
it("rejects invalid currency, discounts and quantities", () => {
  const c = templates.Event;
  expect(() => check({ ...c, currency: "???" })).toThrow();
  expect(() => check({ ...c, discount: 101 })).toThrow();
  expect(() =>
    check({ ...c, items: [{ ...c.items[0], amount: 100000 }] }),
  ).toThrow();
});
it("escapes arbitrary labels", () => {
  expect(
    widget({ ...templates.Event, intro: "<script>alert(1)</script>" }),
  ).not.toContain("<script>alert");
});




// Execute the actual offline script with the form controls it reads on load.
function estimate(c: Config) {
  const markup = widget(c);
  const elements = new Map(
    Array.from(markup.matchAll(/id="(\w+)"/g), ([, id]) => [
      id,
      { textContent: "", value: "", style: {} },
    ] as const),
  );
  const byId = (id: string) => elements.get(id);
  c.items.forEach((item, i) => {
    Object.assign(byId("field" + i) ?? {}, {
      type: "range",
      value: String(item.amount),
    });
  });
  const form = { addEventListener() {} };
  const script = markup.split("<script>")[1].split("</script>")[0];
  runInNewContext(script, {
    document: { getElementById: byId, querySelector: () => form },
  });
  return (id: string) => byId(id)?.textContent;
}

it("applies the threshold, discount, tax and deposit in order", () => {
  const output = estimate({
    ...templates.Photography,
    items: [make("Hours", "slider", 50, 2)],
    fee: 80,
    threshold: 180,
    discount: 10,
    tax: 5,
    deposit: 25,
  });
  expect(output("subtotal")).toBe("$180.00");
  expect(output("discount")).toBe("−$18.00");
  expect(output("tax")).toBe("$8.10");
  expect(output("total")).toBe("$170.10");
  expect(output("deposit")).toBe("$42.53");
  expect(output("balance")).toBe("$127.57");
});

it("rounds line items and percentage ties in currency units", () => {
  const c = {
    ...templates.Photography,
    items: [make("Units", "slider", 0.005, 3)],
    fee: 100.73,
    tax: 10,
  };
  const output = estimate(c);
  expect(output("sum0")).toBe("$0.02");
  expect(output("tax")).toBe("$10.08");
  expect(output("total")).toBe("$110.83");
  for (const [currency, expected] of [["JPY", 111], ["TND", 110.82]] as const) {
    const fmt = new Intl.NumberFormat("de-DE", { style: "currency", currency });
    expect(estimate({ ...c, currency, locale: "de-DE" })("total")).toBe(fmt.format(expected));
  }
});

it("validates optional settings while accepting earlier projects", () => {
  expect(check(templates.Website)).toEqual(templates.Website);
  expect(() => check({ ...templates.Event, deposit: 110 })).toThrow();
  expect(() => check({ ...templates.Event, locale: "invalid" })).toThrow();
  expect(() => check({ ...templates.Event, title: " " })).toThrow();
  expect(() => check({ ...templates.Event, notes: "可".repeat(350000) })).toThrow();
});
