import { expect, it } from "vitest";
import { templates, widget, embed, check } from "./model";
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
