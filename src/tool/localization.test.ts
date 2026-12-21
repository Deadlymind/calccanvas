import { afterEach, expect, it } from "vitest";
import { setDictionary } from "../i18n";
import { check, embed, example, materialize, newItem, templates, widget } from "./model";

afterEach(() => setDictionary("en", {}));

it("localizes only untouched template fields, including after undo", () => {
  const preset = example("Photography");
  const draft = {
    ...preset,
    title: "Plan your shoot",
    items: [{ ...preset.items[0], name: "Save" }, newItem()],
    locale: "de-DE",
  };
  setDictionary("fr", {
    "Plan your shoot": "Planifiez votre séance photo",
    "New item": "Nouveau poste",
    "Hours of coverage": "Durée de la séance en heures",
    Save: "Enregistrer",
  });
  const c = materialize(draft, "fr");
  expect(c.title).toBe("Plan your shoot");
  expect(c.items.map((i) => i.name)).toEqual(["Save", "Nouveau poste"]);
  expect(c.locale).toBe("de-DE");
  expect(materialize(preset, "fr").items[0].name).toBe("Durée de la séance en heures");

  // A saved project contains literal text, even when its labels match keys.
  const loaded = check(JSON.parse(JSON.stringify(c)));
  setDictionary("en", {});
  expect(materialize(loaded, "en")).toEqual(c);
  expect(materialize(preset, "en")).toEqual(templates.Photography);
  expect(materialize(draft, "en").items[1].name).toBe("New item");
});

it("escapes translated widget and embed text, including quantity labels", () => {
  setDictionary("ar", {
    "{item} quantity": "الكمية لبند «{item}»",
    "Copy estimate": "نسخ عرض السعر",
    "Estimated total": "الإجمالي التقديري",
    "Remaining balance": "الرصيد المتبقي",
  });
  const c = {
    ...materialize(example("Website"), "ar"),
    deposit: 25,
    title: 'A&B "عرض"',
  };
  c.items[0].name = "<صور> {item}";
  const markup = widget(c);
  expect(markup).toContain('<html lang="ar" dir="rtl">');
  expect(markup).toContain("الكمية لبند «&lt;صور&gt; {item}»");
  expect(markup).toContain("نسخ عرض السعر");
  expect(markup).toContain("الإجمالي التقديري");
  expect(markup).toContain("الرصيد المتبقي");
  expect(embed(c)).toContain('title="A&amp;B &quot;عرض&quot;"');
  expect(embed(c)).toContain("&amp;lt;صور&amp;gt;");
});
