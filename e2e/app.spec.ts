// The journeys of this app: the till on the home page, writing a calculator,
// and what comes out of it. Every total is worked out by hand here.
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import AxeBuilder from "@axe-core/playwright";
import { type BrowserContext, type Download, expect, type Locator, type Page, test } from "@playwright/test";
import { overflow, report, settle, shoot, sizes, watch } from "./site";

/** What stands in the green display. */
const display = (page: Page) => page.locator(".display output").first();
const says = (total: string) => `Estimated total: ${total}`;
const panel = (page: Page) => page.getByRole("tabpanel");
const names = (page: Page) => page.getByRole("textbox", { name: "Name of the question" });
const textOf = async (download: Download) => readFileSync(await download.path(), "utf8");

async function openEditor(page: Page, address = "/editor/"): Promise<void> {
  await page.goto(address);
  await settle(page);
  await expect(page.locator(".workspace:not([inert])")).toBeVisible();
}
/** A picture of the page once everything on it has come to rest. */
async function picture(page: Page, name: string, whole = false): Promise<void> {
  await page.evaluate(async () => {
    // The calculator lives in a part of its own, which the document does not look into.
    const places = [document, ...[...document.querySelectorAll("*")].flatMap((node) => node.shadowRoot ?? [])];
    const moving = places.flatMap((place) => place.getAnimations()).filter((one) => one.effect?.getComputedTiming().iterations !== Number.POSITIVE_INFINITY);
    await Promise.race([Promise.all(moving.map((one) => one.finished.catch(() => undefined))), new Promise((done) => setTimeout(done, 2000))]);
  });
  await shoot(page, name, whole);
}
/** Waits until the last change has been written down. */
async function kept(page: Page): Promise<void> {
  await page.waitForTimeout(900);
  await expect(page.locator(".saved")).toHaveText("Saved in this browser");
}
async function choose(page: Page, name: string, file: { name: string; text: string }): Promise<void> {
  const opened = page.waitForEvent("filechooser");
  // A key is pressed without a wait, and that can be before the browser knows that the dialog is answered from here.
  await page.evaluate(() => undefined);
  await page.keyboard.press(name);
  const chooser = await opened;
  await chooser.setFiles({ name: file.name, mimeType: "application/json", buffer: Buffer.from(file.text) });
}
/** A calculator with everything in it that can go wrong: a price that nobody shares, a question that waits, and a day. */
const shared = {
  version: 2,
  title: "Share a castle",
  currency: "GBP",
  locale: "en-GB",
  style: "classic",
  questions: [
    { key: "guests", kind: "stepper", name: "How many guests?", min: 0, max: 12, start: 10, way: "formula", formula: "100 / guests" },
    { key: "helper", kind: "switch", name: "Helper", start: false, way: "each", rate: 5 },
    { key: "hours", kind: "number", name: "Hours", min: 1, max: 8, start: 2, way: "each", rate: 10, showIf: "helper" },
    { key: "day", kind: "date", name: "Day", start: "", way: "formula", rate: 90, formula: "if(weekend(day), rate, 0)" },
  ],
  fee: 15,
  tax: 10,
  deposit: 20,
  compare: true,
  request: { way: "form", address: "https://forms.example/share" },
};
/** A project exactly as the editor stored it on 22 December 2026, its first day online. */
const december = {
  version: 2,
  title: "What a shop costs",
  intro: { key: "Custom development for your business." },
  footer: { key: "This estimate covers the cost of building the website. Hosting is billed separately." },
  currency: "EUR",
  style: "classic",
  accent: "#4d55c3",
  questions: [
    { key: "pages", kind: "slider", name: { key: "Pages" }, help: "", min: 1, max: 30, step: 1, unit: "", start: 5, way: "each", rate: 140, tiers: [], above: false, formula: "", options: [], showIf: "" },
    { key: "cms", kind: "switch", name: { key: "Content management" }, help: "", min: 0, max: 10, step: 1, unit: "", start: true, way: "each", rate: 360, tiers: [], above: false, formula: "", options: [], showIf: "" },
    { key: "shop", kind: "switch", name: { key: "E-commerce" }, help: "", min: 0, max: 10, step: 1, unit: "", start: false, way: "each", rate: 1300, tiers: [], above: false, formula: "", options: [], showIf: "" },
    { key: "products", kind: "stepper", name: { key: "Products to enter" }, help: { key: "Text and pictures come from you." }, min: 0, max: 500, step: 10, unit: "", start: 20, way: "each", rate: 4, tiers: [], above: false, formula: "", options: [], showIf: "shop" },
    { key: "training", kind: "slider", name: { key: "Training hours" }, help: "", min: 0, max: 10, step: 1, unit: "", start: 2, way: "each", rate: 45, tiers: [], above: false, formula: "", options: [], showIf: "" },
  ],
  fee: 600,
  own: [],
  minimum: 0,
  discount: 0,
  threshold: 0,
  tax: 0,
  taxed: false,
  deposit: 0,
  compare: false,
  request: { way: "off", mail: "", address: "", phone: false, note: false },
  trials: [{ name: { key: "Small shop" }, answers: { pages: 8, cms: true, shop: true, products: 60, training: 2 }, expected: "3630" }],
};
async function openProject(page: Page, project: Record<string, unknown> & { title: string }): Promise<void> {
  await openEditor(page);
  await choose(page, "ControlOrMeta+o", { name: "project.json", text: JSON.stringify(project) });
  await expect(page.getByRole("textbox", { name: "Title", exact: true })).toHaveText(project.title);
}
/** The page that the open project becomes. */
async function exported(page: Page): Promise<string> {
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download HTML" }).click()]);
  return textOf(download);
}
/** Makes words as long as they can get in other languages, by almost half. */
async function lengthen(page: Page): Promise<void> {
  await page.evaluate(() => {
    // What has been made longer already stays as it is.
    const done = ((window as unknown as { lengthened?: Map<Text, string> }).lengthened ??= new Map<Text, string>());
    const stretch = (root: Node) => {
      const texts: Text[] = [];
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        if (node instanceof Element && node.shadowRoot) stretch(node.shadowRoot);
        if (node instanceof Text && !node.parentElement?.closest("script, style, [translate=no]")) texts.push(node);
      }
      for (const text of texts) {
        if (done.get(text) === text.data) continue;
        text.data = text.data.replace(/\p{L}{3,}/gu, (word) => word + word.slice(-Math.ceil(word.length * 0.4)).toLowerCase());
        done.set(text, text.data);
      }
    };
    stretch(document.body);
  });
  await page.waitForTimeout(150);
}
/** Keys, headings and labels that are wider than the place they stand in. */
const cut = (page: Page): Promise<string[]> =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>("h1:not(.aloud), h2, h3, .key, .extreme, .field-name, .link-button, [role=tab], .top-pages a")]
      .filter((node) => node.checkVisibility() && node.clientWidth > 0 && node.scrollWidth > node.clientWidth + 1)
      .map((node) => `${node.className || node.tagName}: ${node.textContent}`),
  );
/** What a reader would stumble over: weak contrast, missing names, small targets. */
async function faults(page: Page, state: string, within = "body"): Promise<string[]> {
  const { violations } = await new AxeBuilder({ page }).include(within).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  return violations.flatMap(({ id, nodes }) => nodes.slice(0, 5).map(({ target, any }) => `${state}: ${id} ${target.flat().join(" ")} ${any[0]?.message ?? ""}`));
}
/** The background that a calculator believes to stand on, and the colour of its buttons. */
const dress = (calculator: Locator) =>
  calculator.evaluate((host) => {
    const style = host.shadowRoot?.querySelector<HTMLElement>(".calc")?.style;
    return [style?.getPropertyValue("--ground"), style?.getPropertyValue("--accent")];
  });
/** Another website, with nothing of this app in it. */
async function elsewhere(context: BrowserContext, html: string): Promise<{ site: Page; problems: string[] }> {
  const site = await context.newPage();
  const problems = watch(site);
  await site.route("https://bounce.example/**", (route) => (new URL(route.request().url()).pathname === "/" ? route.fulfill({ contentType: "text/html; charset=utf-8", body: html }) : route.fulfill({ status: 204 })));
  await site.goto("https://bounce.example/");
  return { site, problems };
}

test.describe("the till", () => {
  test("counts along and keeps its state on the way to the editor", async ({ page }) => {
    const problems = watch(page);
    await page.goto("/");
    await settle(page);
    const till = page.locator(".till");
    await expect(display(page)).toHaveText(says("£341.28"));
    await till.locator(".castle-key", { hasText: "Pirate ship" }).click();
    await expect(display(page)).toHaveText(says("£371.28"));
    await till.getByRole("switch", { name: "Popcorn machine" }).click();
    await expect(display(page)).toHaveText(says("£318.00"));
    await till.getByRole("switch", { name: "Popcorn machine" }).click();
    await till.locator(".drawer").getByLabel("Helper").fill("40");
    await expect(display(page)).toHaveText(says("£383.28"));
    await picture(page, "app-home-changed");
    await till.getByRole("button", { name: "Copy estimate" }).click();
    await expect(page.locator(".k-toasts")).toContainText("Copied");
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    expect(copied.split("\n")).toEqual(["Price your party", "", "Castle: Pirate ship, £165.00", "Hours: 5 hours, £30.00", "Children: 18 children", "Popcorn machine: £44.40", "On a weekend: Yes", "Helpers: £80.00", "Weekend surcharge: £63.88", "Estimated total: £383.28", "", "Delivery and setting up are included within 20 miles."]);
    await page.getByRole("link", { name: "Build your own calculator" }).click();
    await page.waitForURL("**/editor/");
    await settle(page);
    await expect(display(page)).toHaveText(says("£383.28"));
    await kept(page);
    await page.reload();
    await settle(page);
    await expect(display(page)).toHaveText(says("£383.28"));
    expect(problems).toEqual([]);
  });

  test("works with the keyboard alone", async ({ page }) => {
    await page.goto("/");
    await settle(page);
    await page.locator('input[name="till-castle"]:checked').focus();
    await page.keyboard.press("ArrowRight");
    await expect(display(page)).toHaveText(says("£371.28"));
    await page.keyboard.press("Tab");
    await expect(page.getByLabel("Hours, as a number").first()).toBeFocused();
    await page.keyboard.press("Tab");
    await page.keyboard.press("ArrowRight");
    await expect(display(page)).toHaveText(says("£389.28"));
    await page.keyboard.press("Tab");
    await page.keyboard.press("Enter");
    await expect(display(page)).toHaveText(says("£388.32"));
    // Four children are the fewest. The key rests then, and the keyboard stays where it is.
    for (let presses = 0; presses < 16; presses += 1) await page.keyboard.press("Enter");
    await expect(display(page)).toHaveText(says("£333.84"));
    const fewer = page.getByRole("button", { name: "Children: one less" }).first();
    await expect(fewer).toBeFocused();
    await expect(fewer).toHaveAttribute("aria-disabled", "true");
    await page.keyboard.press("Tab");
    await expect(page.getByLabel("Children, as a number").first()).toBeFocused();
    await page.getByRole("tab", { name: "Helpers" }).focus();
    await page.keyboard.press("ArrowLeft");
    await expect(page.getByRole("tab", { name: "Popcorn machine" })).toBeFocused();
    await expect(page.getByLabel("Write it your way")).toHaveValue("30 + rate * children");
  });

  test("says on the first screen of a phone what it is for", async ({ page }) => {
    // As much as a browser leaves of the screen between its two bars.
    await page.setViewportSize({ width: 390, height: 664 });
    await page.goto("/");
    await settle(page, 1300);
    const title = page.getByRole("heading", { level: 1 });
    await expect(title).toHaveText("Build a price calculator for your website");
    for (const one of [title, page.locator(".till .display"), page.getByRole("link", { name: "Build your own calculator" })]) await expect(one).toBeInViewport({ ratio: 1 });
  });

  test("takes the nearest number when one is typed that does not fit", async ({ page }) => {
    await page.goto("/");
    await settle(page);
    const till = page.locator(".till");
    const hours = till.getByLabel("Hours, as a number");
    await hours.focus();
    await page.keyboard.type("24");
    await expect(till.getByRole("alert")).toHaveText("Use a whole number from 2 to 10.");
    await page.keyboard.press("Tab");
    await expect(hours).toHaveValue("10");
    await expect(display(page)).toHaveText(says("£431.28"));
    await expect(till.getByRole("alert")).toHaveCount(0);
    await hours.fill("");
    await hours.press("Enter");
    await expect(hours).toHaveValue("10");
    await expect(display(page)).toHaveText(says("£431.28"));
  });

  test("shows the same calculator in three websites", async ({ page }) => {
    await page.goto("/");
    await settle(page);
    const accents = new Set<string>();
    for (const shop of ["Bounce & Sons", "After Dark Inflatables", "Wobbly Towers"]) {
      await page.getByRole("tab", { name: shop }).click();
      await expect(page.locator(".site-calculator .total-sum")).toHaveText("£341.28");
      accents.add(await page.locator(".site-calculator").evaluate((host) => host.shadowRoot?.querySelector<HTMLElement>(".calc")?.style.getPropertyValue("--accent") ?? ""));
      await page.locator(".shopfront").scrollIntoViewIfNeeded();
      await picture(page, `app-site-${shop.split(" ")[0].toLowerCase()}`);
    }
    expect(accents.size).toBe(3);
    await page.locator(".site-calculator").getByRole("switch", { name: "Generator" }).click();
    await expect(display(page)).toHaveText(says("£395.28"));
  });

  test("explains a mistake in a formula", async ({ page }) => {
    await page.goto("/");
    await settle(page);
    const field = page.getByLabel("Write it your way");
    await field.fill("rate * roundup(childen / 12)");
    await expect(page.getByRole("alert").filter({ hasText: "childen" })).toHaveText("There is no answer called “childen”. Did you mean “children”?");
    await field.scrollIntoViewIfNeeded();
    await picture(page, "app-home-mistake");
    await field.fill("rate * roundup(children / 6)");
    await expect(display(page)).toHaveText(says("£383.28"));
    await page.getByRole("button", { name: "Put the original rule back" }).click();
    await expect(display(page)).toHaveText(says("£341.28"));
  });
});

test.describe("the editor", () => {
  test("is written on the calculator itself, with undo and redo", async ({ page }) => {
    const problems = watch(page);
    await openEditor(page);
    await page.getByRole("textbox", { name: "Title", exact: true }).fill("Price your bounce");
    await names(page).nth(1).click();
    await expect(panel(page).getByRole("heading", { level: 2 })).toHaveText("Hours");
    await panel(page).getByLabel("Rate", { exact: true }).fill("20");
    await expect(display(page)).toHaveText(says("£353.28"));
    await picture(page, "app-editor-question");
    await page.keyboard.press("ControlOrMeta+z");
    await expect(display(page)).toHaveText(says("£341.28"));
    await expect(panel(page).getByLabel("Rate", { exact: true })).toHaveValue("15");
    await page.keyboard.press("ControlOrMeta+Shift+z");
    await expect(display(page)).toHaveText(says("£353.28"));

    // A new question between two others, named and priced.
    await page.getByRole("button", { name: "Add a question below “Hours”" }).click();
    const kinds = page.getByRole("region", { name: "Add a question", exact: true });
    await expect(kinds.getByRole("button", { name: /^Slider/ })).toBeFocused();
    await expect(kinds.getByRole("button", { name: /^Date/ })).toBeInViewport({ ratio: 1 });
    await page.waitForTimeout(200);
    await picture(page, "app-editor-add");
    await kinds.getByRole("button", { name: /^Switch/ }).click();
    await page.keyboard.type("Candyfloss");
    await expect(names(page).nth(2)).toHaveText("Candyfloss");
    await panel(page).getByLabel("Price when it is on").fill("25");
    await page.getByRole("switch", { name: "Candyfloss" }).click();
    await expect(display(page)).toHaveText(says("£383.28"));

    // Asked only for one castle.
    await panel(page).getByRole("button", { name: "Ask it only if" }).click();
    await expect(display(page)).toHaveText(says("£353.28"));
    await expect(panel(page).getByLabel("Option", { exact: true })).toHaveValue("classic");
    await panel(page).getByLabel("Option", { exact: true }).scrollIntoViewIfNeeded();
    await picture(page, "app-editor-condition");
    await page.getByRole("radio", { name: /Classic castle/ }).click();
    await expect(display(page)).toHaveText(says("£329.28"));

    await kept(page);
    await page.reload();
    await settle(page);
    await expect(page.getByRole("textbox", { name: "Title", exact: true })).toHaveText("Price your bounce");
    await expect(names(page)).toHaveCount(7);
    await expect(display(page)).toHaveText(says("£353.28"));
    expect(problems).toEqual([]);
  });

  test("moves, copies and deletes questions", async ({ page }) => {
    await openEditor(page);
    await names(page).nth(0).click();
    await page.keyboard.press("Escape");
    await page.keyboard.press("Alt+ArrowDown");
    await expect(names(page).nth(1)).toHaveText("Castle");
    await page.keyboard.press("ControlOrMeta+d");
    await expect(names(page).nth(2)).toHaveText("Castle 2");
    await page.keyboard.press("Delete");
    await expect(names(page)).toHaveCount(6);
    await page.keyboard.press("ControlOrMeta+z");
    await expect(names(page)).toHaveCount(7);
    // With the mouse, by the grip, to the very top.
    await names(page).nth(3).click();
    await expect(names(page).nth(3)).toHaveText("Children");
    const grip = page.getByTitle("Drag to another place");
    const from = await grip.boundingBox();
    const to = await names(page).nth(0).boundingBox();
    if (!from || !to) throw new Error("Nothing to drag.");
    await page.mouse.move(from.x + 10, from.y + 10);
    await page.mouse.down();
    await page.mouse.move(from.x + 10, to.y - 10, { steps: 12 });
    await expect(names(page).nth(0)).toHaveText("Children");
    await page.mouse.up();
    await page.keyboard.press("Escape");
    await page.keyboard.press("ControlOrMeta+z");
    await expect(names(page).nth(3)).toHaveText("Children");
  });

  test("leads to a mistake in a formula and waits with the export", async ({ page }) => {
    await openEditor(page);
    await names(page).nth(3).click();
    const formula = panel(page).getByRole("textbox", { name: "Formula" });
    await formula.fill("30 + rate * childs");
    await expect(panel(page).getByRole("alert")).toHaveText("There is no answer called “childs”. Did you mean “children”?");
    await expect(panel(page).getByRole("alert")).toBeInViewport({ ratio: 1 });
    await expect(display(page)).toHaveText("No price for these answers: ?");
    await expect(page.locator('[data-question="popcorn"] .cost')).toHaveText("?");
    await picture(page, "app-editor-mistake");
    await page.getByRole("tab", { name: "Money" }).click();
    await page.getByRole("button", { name: "Download HTML" }).click();
    await expect(page.getByText("A formula needs attention first.")).toBeVisible();
    await page.getByRole("button", { name: "1 formula needs attention" }).click();
    await expect(formula).toBeFocused();
    // Words are put in where the caret is.
    await formula.fill("30 + rate * ");
    await panel(page).getByRole("button", { name: "children", exact: true }).click();
    await expect(formula).toHaveValue("30 + rate * children");
    await expect(display(page)).toHaveText(says("£341.28"));
    // The title of a question is not its name in formulas.
    await formula.fill("30 + 2 * On a weekend");
    await expect(panel(page).getByRole("alert")).toHaveText("In formulas this answer is called “weekend”, in one word.");
  });

  test("asks about a formula that may mean something else", async ({ page }) => {
    await openEditor(page);
    await names(page).nth(3).click();
    const formula = panel(page).getByRole("textbox", { name: "Formula" });
    await formula.fill("min(children * 1,5, 80)");
    const note = panel(page).locator(".field-doubt");
    await expect(note).toHaveText("“1,5” counts as two values. For one number write 1.5, for two put a space after the comma.");
    // The key that turns up below takes room away, but not from what somebody is writing.
    await expect(page.locator(".problem-key")).toBeVisible();
    await expect(formula).toBeInViewport({ ratio: 1 });
    await expect(note).toBeInViewport({ ratio: 1 });
    await picture(page, "app-editor-doubt");
    // It counts as it stands: the smallest of 18, 5 and 80, and a fifth of it for the weekend.
    await expect(display(page)).toHaveText(says("£294.00"));
    await page.getByRole("tab", { name: "Money" }).click();
    await page.getByRole("button", { name: "Have a look at 1 formula" }).click();
    await expect(formula).toBeFocused();
    // Nothing is wrong with it, so nothing is held back. But it is said once more.
    await exported(page);
    await expect(page.locator(".k-toasts")).toContainText("Have a look at this formula.");
    // 18 times 1.5 are 27.
    await formula.fill("min(children * 1,5; 80)");
    await expect(note).toHaveCount(0);
    await expect(display(page)).toHaveText(says("£320.40"));
  });

  test("reads prices the way the language of the page writes them", async ({ page }) => {
    await openEditor(page, "/editor/?lang=de");
    const sum = page.locator(".machine .display output");
    await expect(sum).toContainText("341,28");
    await page.locator("#tab-money").click();
    const fee = panel(page).locator(".amount input").first();
    await fee.fill("1.250,50");
    await fee.press("Tab");
    // The fee, and a fifth of it for the weekend.
    await expect(sum).toContainText("1.841,88");
    // No number at all: it stays there to be repaired, and the last one still counts.
    await fee.fill("12 50 7");
    await fee.press("Tab");
    await expect(panel(page).locator(".field-wrong")).toBeVisible();
    await expect(fee).toHaveValue("12 50 7");
    await expect(sum).toContainText("1.841,88");
  });

  test("takes a double click for one click", async ({ page }) => {
    await openEditor(page);
    const files: string[] = [];
    page.on("download", (one) => files.push(one.suggestedFilename()));
    const tests = page.getByRole("region", { name: "Test orders" });
    await page.getByRole("button", { name: "Download HTML" }).dblclick();
    await tests.getByRole("button", { name: "Save as CSV" }).dblclick();
    await tests.getByRole("button", { name: "Keep this order" }).dblclick();
    await expect(tests.getByRole("textbox", { name: "Name of the order" })).toHaveCount(3);
    await page.waitForTimeout(500);
    await expect(tests.getByRole("textbox", { name: "Name of the order" })).toHaveCount(3);
    expect(files.sort()).toEqual(["Price your party.csv", "Price your party.html"]);
  });

  test("turns the estimate into a table for an invoice", async ({ page }) => {
    await openEditor(page);
    const tests = page.getByRole("region", { name: "Test orders" });
    await page.getByRole("tab", { name: "Money" }).click();
    await panel(page).getByLabel("Minimum order").fill("400");
    await panel(page).getByLabel("Discount (%)").fill("10");
    await panel(page).getByLabel("Tax (%)").fill("20");
    // 341.28 less 34.13 are 307.15, raised by 92.85 to 400, and 80 of tax on it.
    await expect(display(page)).toHaveText(says("£480.00"));
    const [download] = await Promise.all([page.waitForEvent("download"), tests.getByRole("button", { name: "Save as CSV" }).click()]);
    expect(download.suggestedFilename()).toBe("Price your party.csv");
    expect((await textOf(download)).split("\r\n")).toEqual([
      "\uFEFFDescription,Quantity,Unit price,Tax,Currency",
      "Castle: Dragon slide,1,140.00,20%,GBP",
      "Hours: 5 hours,1,30.00,20%,GBP",
      "Children: 18 children,1,0.00,20%,GBP",
      "Popcorn machine,1,44.40,20%,GBP",
      "On a weekend: Yes,1,0.00,20%,GBP",
      "Helpers,1,70.00,20%,GBP",
      "Weekend surcharge,1,56.88,20%,GBP",
      "10% discount,1,-34.13,20%,GBP",
      "Minimum order: raised to £400.00,1,92.85,20%,GBP",
      "",
    ]);
    // Without a price there is no table, and the key says why.
    const send = tests.getByRole("button", { name: "Send to…" });
    await names(page).nth(3).click();
    const formula = panel(page).getByRole("textbox", { name: "Formula" });
    await formula.fill("1 / 0");
    await expect(send).toBeDisabled();
    await expect(send).toHaveAttribute("title", "No price for these answers");
    await tests.getByRole("button", { name: "Save as CSV" }).click();
    await expect(page.locator(".k-toasts")).toContainText("There is no price for these answers, so there is nothing to save.");
    await formula.fill("30");
    await send.click();
    await expect(page.getByRole("button", { name: /^Clean up the rows/ })).toBeVisible();
    await picture(page, "app-editor-send");
  });

  test("runs commands on the project as it is now", async ({ page }) => {
    await openEditor(page);
    const title = page.getByRole("textbox", { name: "Title", exact: true });
    for (const text of ["First thought", "Second thought"]) {
      await title.fill(text);
      await page.waitForTimeout(950);
    }
    await page.keyboard.press("Escape");
    await page.keyboard.press("ControlOrMeta+k");
    await page.getByRole("combobox", { name: "Search or run a command" }).fill("download");
    const [download] = await Promise.all([page.waitForEvent("download"), page.keyboard.press("Enter")]);
    expect(download.suggestedFilename()).toBe("Second thought.html");
  });

  test("tests prices with orders that are kept", async ({ page }) => {
    await openEditor(page);
    const tests = page.getByRole("region", { name: "Test orders" });
    await tests.getByRole("button", { name: /^Smallest order/ }).click();
    await expect(display(page)).toHaveText(says("£130.00"));
    await tests.getByRole("button", { name: /^Largest order/ }).click();
    await expect(display(page)).toHaveText(says("£620.40"));
    // Both are lit while the mouse still rests on them.
    await expect(tests.getByRole("button", { name: /^Largest order/ })).toHaveCSS("background-color", "rgb(196, 231, 184)");
    const view = page.getByRole("button", { name: "Preview", exact: true });
    await view.click();
    await expect(view).toHaveCSS("background-color", "rgb(61, 52, 105)");
    await view.click();
    await tests.getByRole("button", { name: "Keep this order" }).click();
    await page.keyboard.type("The works");
    await expect(tests.getByRole("textbox", { name: "Name of the order" }).last()).toHaveValue("The works");
    await expect(tests.getByRole("textbox", { name: "Name of the order" })).toHaveCount(3);
    await page.getByRole("tab", { name: "Money" }).click();
    await panel(page).getByLabel("Base fee").fill("10");
    // Ten more, and the weekend share of it.
    await expect(tests.getByRole("button", { name: /“The works” changed by \+£12\.00/ })).toBeVisible();
    await picture(page, "app-editor-money");
    await tests.getByRole("button", { name: /“The works” changed by/ }).click();
    await expect(tests.getByText("as expected")).toHaveCount(1);
    await page.keyboard.press("ControlOrMeta+z");
    await expect(tests.getByText("as expected")).toHaveCount(0);
  });

  test("has room for enormous amounts", async ({ page }) => {
    await openEditor(page);
    await names(page).nth(1).click();
    await panel(page).getByLabel("Rate", { exact: true }).fill("999999999");
    await expect(display(page)).toHaveText(says("£2,400,000,302.88"));
    await expect(page.getByRole("button", { name: /^Largest order/ })).toHaveText(/£8,\d{3}/);
    const outside = await page.evaluate(() =>
      [document, document.querySelector(".canvas")?.shadowRoot]
        .flatMap((root) => [...(root?.querySelectorAll(".display-sum > *, .total-sum, .extreme strong, .receipt-total strong") ?? [])])
        .filter((sum) => {
          const [inner, outer] = [sum.getBoundingClientRect(), sum.parentElement?.getBoundingClientRect() ?? new DOMRect()];
          return inner.left < outer.left - 1 || inner.right > outer.right + 1;
        })
        .map((sum) => sum.textContent),
    );
    expect(outside).toEqual([]);
    await picture(page, "app-editor-enormous");
  });

  test("sets volume prices, options and lines of its own", async ({ page }) => {
    await openEditor(page, "/editor/?template=shirts");
    expect(new URL(page.url()).search).toBe("");
    await expect(display(page)).toHaveText(says("€750.00"));
    await names(page).nth(0).click();
    await picture(page, "app-editor-volume");
    await page.getByRole("spinbutton", { name: "T-shirts" }).fill("100");
    await expect(display(page)).toHaveText(says("€900.00"));
    await panel(page).getByRole("switch", { name: "Only pieces above a step get its price" }).click();
    // 25 at 14.50, 75 at 11.90 and the second colour.
    await expect(display(page)).toHaveText(says("€1,315.00"));
    // "Above 25" begins with the 26th, on the stairs and in the field.
    await expect(panel(page).locator(".stairs small").first()).toHaveText("1–25");
    await expect(panel(page).getByLabel("Above a quantity of").first()).toHaveValue("25");
    await picture(page, "app-editor-above");
    await names(page).nth(2).click();
    await panel(page).getByRole("button", { name: "Add an option" }).click();
    await panel(page).getByLabel("Option 4").fill("Hemp");
    await panel(page).getByLabel("Price of “Hemp”").fill("1");
    await page.locator(".canvas").getByRole("combobox", { name: "Fabric" }).selectOption("hemp");
    await expect(display(page)).toHaveText(says("€1,415.00"));
    await page.getByRole("tab", { name: "Money" }).click();
    await panel(page).getByRole("button", { name: "Add a percentage" }).click();
    await expect(display(page)).toHaveText(says("€1,556.50"));
    await panel(page).getByLabel("Tax (%)").fill("21");
    await expect(display(page)).toHaveText(says("€1,883.37"));
  });

  test("keeps several projects and brings back a deleted one", async ({ page }) => {
    await openEditor(page);
    const shelf = page.getByRole("region", { name: "Projects" });
    const button = page.locator(".project-button");
    await page.getByRole("textbox", { name: "Title", exact: true }).fill("First one");
    await kept(page);
    await button.click();
    await shelf.getByRole("button", { name: "House move" }).click();
    await expect(page.getByRole("textbox", { name: "Title", exact: true })).toHaveText("What does the move cost?");
    await page.getByRole("textbox", { name: "Title", exact: true }).fill("Second one");
    // Opening another project at once must not lose what was just typed.
    await button.click();
    await shelf.getByRole("button", { name: /^First one/ }).click();
    await expect(page.getByRole("textbox", { name: "Title", exact: true })).toHaveText("First one");
    await button.click();
    await expect(shelf.getByRole("button", { name: /^Second one/ })).toBeVisible();
    await page.waitForTimeout(250);
    await picture(page, "app-editor-projects");
    await shelf.getByRole("button", { name: "Delete “First one”" }).click();
    await expect(page.getByRole("textbox", { name: "Title", exact: true })).toHaveText("Second one");
    await page.locator(".k-toasts").getByRole("button", { name: "Undo", exact: true }).click();
    await button.click();
    await shelf.getByRole("button", { name: /^First one/ }).click();
    await expect(page.getByRole("textbox", { name: "Title", exact: true })).toHaveText("First one");
    await page.goto("/privacy/");
    await expect(page.getByText("2 projects are saved in this browser.")).toBeVisible();
    await page.getByRole("button", { name: "Clear saved work" }).click();
    await page.getByRole("button", { name: "Delete all projects for good" }).click();
    await expect(page.getByText("No projects are saved in this browser.")).toBeVisible();
  });

  test("keeps what was written just before the page is left", async ({ page }) => {
    const title = page.getByRole("textbox", { name: "Title", exact: true });
    await openEditor(page);
    await title.fill("Written and gone");
    await page.reload();
    await settle(page);
    await expect(title).toHaveText("Written and gone");
    await title.fill("Gone again");
    await page.goto("/faq/");
    await openEditor(page);
    await expect(title).toHaveText("Gone again");
  });

  test("opens what was stored on its first day online", async ({ page }) => {
    await page.goto("/faq/");
    await page.evaluate(async (value) => {
      const [id, at] = ["k3x9m2qa", Date.UTC(2026, 11, 22, 21)];
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open("loadout", 1);
        request.onupgradeneeded = () => request.result.createObjectStore("drafts");
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      await new Promise((resolve) => {
        const change = db.transaction("drafts", "readwrite");
        change.objectStore("drafts").put({ version: 2, at, value }, `project-${id}`);
        change.oncomplete = resolve;
      });
      db.close();
      localStorage.setItem("calccanvas:projects", JSON.stringify([{ id, title: value.title, at }]));
      localStorage.setItem("calccanvas:last", id);
    }, december);
    await openEditor(page);
    const title = page.getByRole("textbox", { name: "Title", exact: true });
    await expect(title).toHaveText("What a shop costs");
    // 5 pages at 140, 360, 2 hours at 45 and the fee of 600.
    await expect(display(page)).toHaveText(says("€1,750.00"));
    // 8 pages at 140, 360, 1300, 60 products at 4, 90 and 600. It was kept when a page cost 130.
    const order = page.locator(".receipt").first();
    await expect(order.locator(".receipt-total")).toContainText("€3,710.00");
    await expect(order.locator(".receipt-change")).toContainText("+€80.00");
    await title.fill("What a larger shop costs");
    await kept(page);
    await page.reload();
    await expect(title).toHaveText("What a larger shop costs");
    await expect(display(page)).toHaveText(says("€1,750.00"));
  });

  test("keeps a project in step between two tabs", async ({ page, context }) => {
    const title = (tab: Page) => tab.getByRole("textbox", { name: "Title", exact: true });
    await openEditor(page);
    await title(page).fill("From the first tab");
    await kept(page);
    const other = await context.newPage();
    await openEditor(other);
    await expect(title(other)).toHaveText("From the first tab");
    await title(other).fill("From the second tab");
    await expect(title(page)).toHaveText("From the second tab");
    // The first tab was worked in before. Leaving it must not bring back what it knew then.
    await page.goto("/privacy/");
    await expect(page.getByText("1 project is saved in this browser.")).toBeVisible();
    await openEditor(other);
    await expect(title(other)).toHaveText("From the second tab");
    // Nor does a deleted project come back from a tab that still shows it.
    await title(other).fill("About to go");
    await kept(other);
    await page.getByRole("button", { name: "Clear saved work" }).click();
    await page.getByRole("button", { name: "Delete all projects for good" }).click();
    await expect(title(other)).toHaveText("Price your party");
    await other.goto("/privacy/");
    await expect(other.getByText("No projects are saved in this browser.")).toBeVisible();
  });

  test("keeps both versions when two tabs change a project at once", async ({ page, context }) => {
    const title = (tab: Page) => tab.getByRole("textbox", { name: "Title", exact: true });
    const messages = page.locator(".k-toasts");
    await openEditor(page);
    await title(page).fill("Before");
    await kept(page);
    const other = await context.newPage();
    await openEditor(other);
    await expect(title(other)).toHaveText("Before");
    // What changes in the first second is not taken for the work of a person.
    await other.waitForTimeout(1200);
    await title(page).fill("Written here");
    await page.waitForTimeout(300);
    await title(other).fill("Written there");
    // The later one counts. The tab with the other one says so, and offers it.
    await expect(title(page)).toHaveText("Written there");
    await expect(messages).toContainText("You also changed this in another tab. Here is the newer version.");
    await picture(page, "app-editor-versions");
    await page.setViewportSize(sizes.phone);
    await picture(page, "app-phone-versions");
    await page.setViewportSize(sizes.desktop);
    await messages.getByRole("button", { name: "Show the other one" }).click();
    await expect(title(page)).toHaveText("Written here");
    await expect(title(other)).toHaveText("Written here");
    await messages.getByRole("button", { name: "Switch back" }).click();
    await expect(title(page)).toHaveText("Written there");
    await expect(title(other)).toHaveText("Written there");
    await openEditor(page);
    await expect(title(page)).toHaveText("Written there");
  });

  test("lets the limits of a number make way for each other", async ({ page }) => {
    await openEditor(page);
    await names(page).nth(1).click();
    const box = (name: string) => panel(page).getByLabel(name, { exact: true });
    const type = async (name: string, text: string) => {
      await box(name).focus();
      await page.keyboard.type(text);
      await page.keyboard.press("Tab");
    };
    const limits = async (minimum: string, maximum: string, step: string) => {
      await expect(box("Minimum")).toHaveValue(minimum);
      await expect(box("Maximum")).toHaveValue(maximum);
      await expect(box("Step")).toHaveValue(step);
    };
    await limits("2", "10", "1");
    await type("Minimum", "20");
    await limits("20", "21", "1");
    await expect(box("Starting value")).toHaveValue("20");
    await type("Maximum", "50");
    await limits("20", "50", "1");
    await type("Step", "10");
    await type("Maximum", "26");
    await limits("20", "26", "6");
    await page.keyboard.press("ControlOrMeta+z");
    await limits("20", "50", "10");
  });

  test("shows its example only to those who have no project", async ({ page }) => {
    const example = page.locator(".first-state");
    await openEditor(page);
    await page.getByRole("textbox", { name: "Title", exact: true }).fill("My own");
    await kept(page);
    // The page as it stands before its scripts have arrived.
    await page.route(/\.js(\?|$)/, (route) => route.abort());
    await page.reload();
    await expect(page.locator(".sheet")).toBeVisible();
    await expect(example).toBeHidden();
    await expect(page.locator(".project-button")).toBeHidden();
    await picture(page, "app-editor-waits");
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await expect(example.locator("h2")).toHaveText("Price your party");
    await expect(example).toBeVisible();
    await page.goto("/editor/?template=move");
    await expect(example).toBeHidden();
  });

  test("saves a project file and refuses a broken one", async ({ page }) => {
    await openEditor(page, "/editor/?template=move");
    const before = await display(page).textContent();
    const [download] = await Promise.all([page.waitForEvent("download"), page.keyboard.press("ControlOrMeta+Shift+s")]);
    expect(download.suggestedFilename()).toBe("What does the move cost.json");
    const text = await textOf(download);
    expect(JSON.parse(text)).toMatchObject({ version: 2, currency: "EUR", minimum: 280, deposit: 20 });
    await openEditor(page);
    await choose(page, "ControlOrMeta+o", { name: "broken.json", text: text.slice(0, 200) });
    await expect(page.getByText("broken.json could not be opened.")).toBeVisible();
    await expect(page.getByText("This file is damaged or is not a project. Open a .json file that CalcCanvas saved.")).toBeVisible();
    await choose(page, "ControlOrMeta+o", { name: "move.json", text });
    await expect(page.getByRole("textbox", { name: "Title", exact: true })).toHaveText("What does the move cost?");
    await expect(display(page)).toHaveText(before ?? "");
  });
});

test.describe("what comes out", () => {
  test("asks for no price where a formula fails, wherever a price stands", async ({ page, context }) => {
    let sent = new URLSearchParams();
    await context.route("https://forms.example/**", (route) => {
      sent = new URLSearchParams(route.request().postData() ?? "");
      return route.fulfill({ contentType: "text/html", body: "Thank you" });
    });
    const none = "These answers cannot be priced automatically. Please get in touch.";
    await openProject(page, shared);
    // 100 for ten people, 15 for every order and a tenth of tax.
    await expect(display(page)).toHaveText(says("£27.50"));
    // The editor has found the answers without a price by itself.
    await page.getByRole("button", { name: "Some answers have no price" }).click();
    await expect(display(page)).toHaveText("No price for these answers: ?");
    await expect(page.locator(".canvas .sums:visible")).toHaveCount(0);
    await picture(page, "app-editor-no-price");
    const { site, problems } = await elsewhere(context, await exported(page));
    await expect(page.locator(".k-toasts")).toContainText("Whoever chooses them is asked to get in touch.");

    const total = site.locator(".total-sum");
    await expect(total).toHaveText("£27.50");
    await site.getByRole("button", { name: "Keep to compare" }).click();
    await site.getByRole("spinbutton", { name: "How many guests?" }).fill("0");
    await expect(total).toHaveText("?");
    await expect(site.locator(".trouble")).toHaveText(none);
    // No subtotal, no tax and no deposit of something that is not known.
    await expect(site.locator(".sums:visible")).toHaveCount(0);
    await site.getByRole("button", { name: "Keep to compare" }).click();
    await expect(site.locator(".kept-total")).toHaveText(["£27.50", "?"]);
    await expect(site.locator(".kept-total[data-lowest]")).toHaveCount(0);
    await picture(site, "app-export-no-price");
    await site.getByRole("button", { name: "Copy estimate" }).click();
    await expect(site.getByRole("button", { name: "Copied" })).toBeVisible();
    expect((await site.evaluate(() => navigator.clipboard.readText())).split("\n")).toEqual(["Share a castle", "", "How many guests? 0, ?", "Base fee: £15.00", `Estimated total: ${none}`]);
    await site.getByRole("button", { name: "Request a quote" }).click();
    await site.getByLabel("Your name").fill("Ada");
    await site.getByLabel("Your email").fill("ada@bounce.example");
    await Promise.all([context.waitForEvent("page"), site.getByRole("button", { name: "Send request" }).click()]);
    await expect.poll(() => sent.get("total")).toBe("?");
    expect(sent.get("quote")).toContain(none);
    // The hours are only asked together with a helper, and nobody wanted one.
    expect(JSON.parse(sent.get("answers") ?? "")).toEqual({ guests: 0, helper: false, day: "" });
    expect(problems).toEqual([]);
  });

  test("says why an answer was not taken as it was typed", async ({ page, context }) => {
    await openProject(page, shared);
    const { site, problems } = await elsewhere(context, await exported(page));
    const total = site.locator(".total-sum");
    const note = site.locator(".limit:visible");
    const guests = site.getByRole("spinbutton", { name: "How many guests?" });
    await guests.fill("500");
    await guests.press("Tab");
    await expect(guests).toHaveValue("12");
    await expect(note).toHaveText("Only numbers from 0 to 12 are possible here.");
    await expect(guests).toHaveAccessibleDescription("Only numbers from 0 to 12 are possible here.");
    // 8.33 and 15, and 2.33 of tax.
    await expect(total).toHaveText("£25.66");
    await picture(site, "app-export-limit");
    // At its end a button does nothing any more, and the keyboard stays where it is.
    const more = site.getByRole("button", { name: "How many guests?: one more" });
    await more.focus();
    await site.keyboard.press("Enter");
    await expect(guests).toHaveValue("12");
    await expect(more).toBeFocused();
    await expect(more).toHaveAttribute("aria-disabled", "true");
    await expect(note).toHaveCount(0);

    // A Saturday long ago costs nothing, because nobody can have it. One that comes is on a weekend.
    const day = site.getByLabel("Day", { exact: true });
    await day.fill("2020-01-04");
    await expect(note).toHaveText("Please choose a day from today on.");
    await expect(total).toHaveText("£25.66");
    const saturday = new Date();
    saturday.setDate(saturday.getDate() + 13 - saturday.getDay());
    await day.fill([saturday.getFullYear(), `${saturday.getMonth() + 1}`.padStart(2, "0"), `${saturday.getDate()}`.padStart(2, "0")].join("-"));
    await expect(note).toHaveCount(0);
    await expect(total).toHaveText("£124.66");
    expect(problems).toEqual([]);
  });

  test("cuts a mail that would be too long to open, and says so", async ({ page, context }) => {
    const questions = Array.from({ length: 24 }, (_, index) => ({ kind: "number", name: `Кількість надувних замків для гостей ${index + 1}`, min: 0, max: 9, start: 1, way: "each", rate: 2 }));
    await openProject(page, { ...shared, title: "Ціна свята", questions, request: { way: "mail", mail: "hello@bounce.example" } });
    const { site, problems } = await elsewhere(context, await exported(page));
    const href = (await site.getByRole("link", { name: "Request a quote" }).getAttribute("href")) ?? "";
    // Windows opens no mail for an address that is much longer.
    expect(href.length).toBeLessThanOrEqual(1900);
    // 24 times 2 and 15 are 63, and a tenth of tax.
    expect(new URL(href).searchParams.get("body")).toMatch(/Estimated total: £69\.30$/);
    await expect(site.getByText("The estimate is too long for a mail. Please copy it and paste it there.")).toBeVisible();
    expect(problems).toEqual([]);
  });

  test("is a page that comes to the same totals", async ({ page, context }) => {
    await openEditor(page, "/editor/?template=shirts");
    const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download HTML" }).click()]);
    expect(download.suggestedFilename()).toBe("Printed T-shirts.html");
    const { site, problems } = await elsewhere(context, await textOf(download));
    await expect(site.getByRole("heading", { level: 1 })).toHaveText("Printed T-shirts");
    await expect(site.locator(".total-sum")).toHaveText("€750.00");
    await site.getByRole("spinbutton", { name: "T-shirts" }).fill("100");
    await expect(site.locator(".total-sum")).toHaveText("€900.00");
    await site.getByRole("button", { name: "Print colours: one more" }).click();
    await expect(site.locator(".total-sum")).toHaveText("€960.00");
    await picture(site, "app-export-page");
    // On a phone the total stays at the edge until the real one comes into view.
    await site.setViewportSize(sizes.phone);
    await site.evaluate(() => scrollTo(0, 0));
    const peek = site.locator(".peek > div");
    await expect(peek).toBeVisible();
    await expect(peek.locator("strong")).toHaveText("€960.00");
    expect(await overflow(site)).toEqual([]);
    await picture(site, "app-export-phone");
    await site.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
    await expect(peek).toBeHidden();
    expect(problems).toEqual([]);
  });

  test("works from a file alone, without a connection and with the keys only", async ({ page, context }) => {
    await openEditor(page);
    const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download HTML" }).click()]);
    const file = test.info().outputPath("castle.html");
    await download.saveAs(file);
    const address = pathToFileURL(file).href;
    const site = await context.newPage();
    const problems = watch(site);
    const asked: string[] = [];
    site.on("request", (request) => asked.push(request.url()));
    await context.setOffline(true);
    await site.goto(address);
    const total = site.locator(".total-sum");
    await expect(total).toHaveText("£341.28");
    // What a screen reader says on the way, and what each key does to the total.
    for (const [key, role, name, sum] of [
      ["Tab", "radio", /^Dragon slide\s*£140\.00$/, "£341.28"],
      ["ArrowRight", "radio", /^Pirate ship\s*£165\.00$/, "£371.28"],
      ["Tab", "slider", "Hours", "£371.28"],
      ["ArrowRight", "slider", "Hours", "£389.28"],
      ["Tab", "spinbutton", "Hours, as a number", "£389.28"],
      ["Tab", "button", "Children: one less", "£389.28"],
      ["Enter", "button", "Children: one less", "£388.32"],
      ["Tab", "spinbutton", "Children", "£388.32"],
      ["Tab", "button", "Children: one more", "£388.32"],
      ["Tab", "switch", "Popcorn machine", "£388.32"],
      ["Space", "switch", "Popcorn machine", "£336.00"],
      ["Tab", "switch", "Generator", "£336.00"],
      ["Space", "switch", "Generator", "£390.00"],
      ["Tab", "switch", "On a weekend", "£390.00"],
      ["Space", "switch", "On a weekend", "£325.00"],
    ] as const) {
      await site.keyboard.press(key);
      await expect(site.getByRole(role, { name, exact: true }), `${key} leads to ${name}`).toBeFocused();
      await expect(total).toHaveText(sum);
    }
    await expect(site.locator(".spoken")).toHaveText("Estimated total: £325.00");
    expect(asked.filter((one) => !one.startsWith("data:"))).toEqual([address]);
    expect(problems).toEqual([]);
  });

  test("counts while a button is held, follows the night and keeps its buttons in reach", async ({ page, context }) => {
    await openEditor(page);
    const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download HTML" }).click()]);
    const { site, problems } = await elsewhere(context, await textOf(download));
    const children = site.getByRole("spinbutton", { name: "Children" });
    await site.getByRole("button", { name: "Children: one less" }).hover();
    await site.mouse.down();
    await expect(children).toHaveValue("4");
    await site.mouse.up();
    // The button reached its end under the finger. It must not go on counting.
    await site.getByRole("button", { name: "Children: one more" }).click();
    await site.waitForTimeout(400);
    await expect(children).toHaveValue("5");

    const colours = () =>
      site.locator("[data-calccanvas]").evaluate((host) => {
        const { style } = host.shadowRoot?.querySelector<HTMLElement>(".calc") ?? document.body;
        return [style.colorScheme, style.getPropertyValue("--ground") === "rgb(255 255 255)", style.getPropertyValue("--accent") === "rgb(255 255 255)"];
      });
    expect(await colours()).toEqual(["light", true, false]);
    await site.emulateMedia({ colorScheme: "dark" });
    await expect.poll(colours).toEqual(["dark", false, false]);
    await picture(site, "app-export-dark");

    // The bill is taller than this window. Halfway down the questions, its last button is already there.
    await site.setViewportSize({ width: 1000, height: 560 });
    await site.evaluate(() => scrollTo(0, 260));
    await expect(site.getByRole("button", { name: "Start again" })).toBeInViewport({ ratio: 1 });
    expect(problems).toEqual([]);
  });

  test("dresses like the page it is pasted into, or stays in a frame", async ({ page, context }) => {
    await openEditor(page);
    await page.getByRole("button", { name: "Embed", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "Put it on your website" });
    const code = dialog.getByLabel("Embed code");
    await picture(page, "app-editor-embed");
    const { site, problems } = await elsewhere(
      context,
      `<!doctype html><style>body{margin:40px;font:18px/1.5 Georgia;background:#10241f;color:#f3efe2}a{color:#ffb454}button{background:red;border-radius:0}</style><h1>Parties</h1><p>Ask <a href="#">the brothers</a>.</p>${await code.inputValue()}`,
    );
    await expect(site.locator(".total-sum")).toHaveText("£341.28");
    const look = await site.locator("[data-calccanvas]").evaluate((host) => {
      const calc = host.shadowRoot?.querySelector<HTMLElement>(".calc");
      const step = host.shadowRoot?.querySelector(".step");
      if (!calc || !step) return [];
      return [getComputedStyle(calc).fontFamily, getComputedStyle(calc).color, calc.style.getPropertyValue("--accent"), getComputedStyle(step).backgroundColor];
    });
    expect(look).toEqual(["Georgia", "rgb(243, 239, 226)", "rgb(255 180 84)", "rgba(0, 0, 0, 0)"]);
    await picture(site, "app-export-embedded");
    expect(problems).toEqual([]);

    // Only a part of this page changes its colours, slowly, and nobody tells the calculator.
    const slow = await elsewhere(
      context,
      `<!doctype html><title>Parties</title><style>main{padding:40px;background:#10241f;color:#f3efe2;transition:background-color .4s,color .4s}main a{color:#ffb454}.day{background:#fffdf5;color:#222}.day a{color:#0b5fa5}</style><main>${await code.inputValue()}</main>`,
    );
    const pasted = slow.site.locator("[data-calccanvas]");
    await expect.poll(() => dress(pasted)).toEqual(["rgb(16 36 31)", "rgb(255 180 84)"]);
    await slow.site.locator("main").evaluate((main) => main.classList.add("day"));
    await expect.poll(() => dress(pasted)).toEqual(["rgb(255 253 245)", "rgb(11 95 165)"]);
    expect(slow.problems).toEqual([]);

    // The same code twice on a page, once in a narrow column: each counts by itself. In a part that scrolls, nothing reaches out of there.
    const box = `<main>${await code.inputValue()}</main>`;
    const boxed = await elsewhere(context, `<!doctype html><style>body{margin:0}main{height:300px;overflow:auto}main:first-of-type{width:280px}</style>${box}${box}`);
    await boxed.site.getByRole("button", { name: "Children: one more" }).last().click();
    await expect(boxed.site.locator(".total-sum")).toHaveText(["£341.28", "£342.24"]);
    expect(await boxed.site.evaluate(() => [document.documentElement.scrollHeight <= innerHeight, (document.querySelector("main")?.scrollHeight ?? 0) > 600])).toEqual([true, true]);
    expect(await boxed.site.locator("main").evaluateAll((parts) => parts.map((part) => part.scrollWidth - part.clientWidth))).toEqual([0, 0]);
    expect(boxed.problems).toEqual([]);

    await dialog.getByText("Sealed frame").click();
    const framed = await elsewhere(context, `<body style="margin:0;width:900px">${await code.inputValue()}</body>`);
    const inside = framed.site.frameLocator("iframe");
    await expect(inside.locator(".total-sum")).toHaveText("£341.28");
    expect(await inside.locator("html").evaluate((root) => root.scrollHeight <= root.clientHeight + 1)).toBe(true);
    // Cut off from the page, but not from the clipboard.
    await inside.getByRole("button", { name: "Copy estimate" }).click();
    await expect(inside.getByRole("button", { name: "Copied" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
  });

  test("copies, mails and prints the estimate", async ({ page, context }) => {
    test.setTimeout(120_000);
    const estimate = ["Price your party", "", "Castle: Dragon slide, £140.00", "Hours: 5 hours, £30.00", "Children: 18 children", "Popcorn machine: £44.40", "On a weekend: Yes", "Helpers: £70.00", "Weekend surcharge: £56.88", "Estimated total: £341.28", "", "Delivery and setting up are included within 20 miles."];
    await openEditor(page);
    // What would go to a printer: the page itself, or the sheet that is laid into it.
    await context.addInitScript(() => {
      const sheets: string[][] = [];
      Object.assign(window, { sheets });
      window.print = () => {
        sheets.push(["the page itself"]);
      };
      const { get } = Object.getOwnPropertyDescriptor(HTMLIFrameElement.prototype, "contentWindow") as PropertyDescriptor;
      Object.defineProperty(HTMLIFrameElement.prototype, "contentWindow", {
        get() {
          const inner: Window | null = get?.call(this);
          if (inner) inner.print = () => void sheets.push([...inner.document.querySelectorAll("h1, p, tr")].map((node) => [...node.querySelectorAll("td")].map((cell) => cell.textContent).join(" = ") || (node.textContent ?? "")));
          return inner;
        },
      });
    });
    const sheets = (site: Page) => site.evaluate(() => (window as unknown as { sheets: string[][] }).sheets);

    await page.getByRole("tab", { name: "Visitors" }).click();
    await panel(page).getByText("By mail", { exact: true }).click();
    await panel(page).getByLabel("Your mail address").fill("hello@bounce.example");
    const { site, problems } = await elsewhere(context, await exported(page));
    await site.getByRole("button", { name: "Copy estimate" }).click();
    await expect(site.getByRole("button", { name: "Copied" })).toBeVisible();
    expect(await site.evaluate(() => navigator.clipboard.readText())).toBe(estimate.join("\n"));
    const request = site.getByRole("link", { name: "Request a quote" });
    const mail = async () => {
      await request.dispatchEvent("pointerdown");
      return new URL((await request.getAttribute("href")) ?? "");
    };
    const first = await mail();
    expect([first.protocol, first.pathname, first.searchParams.get("subject"), first.searchParams.get("body")]).toEqual(["mailto:", "hello@bounce.example", "Price your party", estimate.join("\r\n")]);
    await site.getByRole("switch", { name: "On a weekend" }).click();
    expect((await mail()).searchParams.get("body")).toContain("Estimated total: £284.40");
    await site.getByRole("button", { name: "Print estimate" }).click();
    expect(await sheets(site)).toEqual([["the page itself"]]);
    expect(problems).toEqual([]);

    // On paper every look is black on white, also when the device is dark, and nothing is left that can be pressed.
    const date = await site.evaluate(() => new Intl.DateTimeFormat("en-GB", { dateStyle: "long" }).format(new Date()));
    await page.getByRole("tab", { name: "Look" }).click();
    for (const look of ["Like the page", "Classic", "Counter", "Night", "Poster", "Sketch"]) {
      await panel(page).getByText(look, { exact: true }).click();
      const { site: paper } = await elsewhere(context, await exported(page));
      await paper.emulateMedia({ media: "print", colorScheme: "dark" });
      await paper.evaluate(() => dispatchEvent(new Event("beforeprint")));
      await expect(paper.locator(".dated"), look).toHaveText(date);
      await expect(paper.locator(".total-sum"), look).toHaveText("£341.28");
      for (const gone of [".questions", ".ask", ".actions"]) await expect(paper.locator(gone), look).toBeHidden();
      const looks = await paper.locator(".title, .line-name, .total-sum, .bill, .total").evaluateAll((nodes) => nodes.map((node) => `${getComputedStyle(node).color} on ${getComputedStyle(node).backgroundColor}`));
      expect([...new Set(looks)], look).toEqual(["rgb(0, 0, 0) on rgba(0, 0, 0, 0)"]);
      expect(await faults(paper, `${look} on paper`)).toEqual([]);
      if (look === "Night" || look === "Poster") await picture(paper, `app-export-paper-${look.toLowerCase()}`);
      await paper.close();
    }

    // Inside another page only the estimate is printed, not the page.
    await page.getByRole("button", { name: "Embed", exact: true }).click();
    const code = page.getByRole("dialog", { name: "Put it on your website" }).getByLabel("Embed code");
    const around = await elsewhere(context, `<!doctype html><title>Parties</title><h1>Parties</h1>${await code.inputValue()}`);
    await around.site.getByRole("button", { name: "Print estimate" }).click();
    expect(await sheets(around.site)).toEqual([
      ["Price your party", date, "CastleDragon slide = £140.00", "Hours5 hours = £30.00", "Children18 children = ", "Popcorn machine = £44.40", "On a weekendYes = ", "Helpers = £70.00", "Weekend surcharge = £56.88", "Estimated total = £341.28", "Delivery and setting up are included within 20 miles."],
    ]);
    expect(around.problems).toEqual([]);

    // The editor itself prints the calculator, not its tools.
    await page.keyboard.press("Escape");
    await page.emulateMedia({ media: "print" });
    for (const gone of [".machine", ".rail", ".workspace-top", ".add-row", ".top"]) await expect(page.locator(gone), gone).toBeHidden();
    await expect(page.locator(".sheet .total-sum")).toBeVisible();
    await picture(page, "app-editor-paper");
    // Also at night, when the counter is dark.
    await page.emulateMedia({ media: "print", colorScheme: "dark" });
    await expect(page.locator("html")).toHaveClass(/dark/);
    await expect(page.locator("body")).toHaveCSS("background-color", "rgb(255, 255, 255)");
    await expect(page.locator(".sheet .total-sum")).toHaveCSS("color", "rgb(0, 0, 0)");
  });

  test("sends a request with the itemised estimate and compares two of them", async ({ page, context }) => {
    let sent = new URLSearchParams();
    await context.route("https://forms.example/**", (route) => {
      sent = new URLSearchParams(route.request().postData() ?? "");
      return route.fulfill({ contentType: "text/html", body: "Thank you" });
    });
    await openEditor(page);
    await page.getByRole("tab", { name: "Visitors" }).click();
    await panel(page).getByText("With a form").click();
    await panel(page).getByLabel("Address that receives the form").fill("https://forms.example/bounce");
    await expect(page.locator(".canvas").getByRole("button", { name: "Request a quote" })).toBeInViewport({ ratio: 1 });
    await page.waitForTimeout(400);
    await picture(page, "app-editor-visitors");
    await page.getByRole("button", { name: "Preview" }).click();
    const calculator = page.locator(".sheet");
    await calculator.getByRole("button", { name: "Request a quote" }).click();
    await calculator.getByLabel("Your name").fill("Ada");
    await calculator.getByLabel("Your email").fill("ada@bounce.example");
    await Promise.all([context.waitForEvent("page"), calculator.getByRole("button", { name: "Send request" }).click()]);
    await expect.poll(() => sent.get("total")).toBe("£341.28");
    expect(Object.fromEntries(sent)).toMatchObject({ name: "Ada", email: "ada@bounce.example", currency: "GBP" });
    expect(sent.get("quote")).toContain("Helpers: £70.00");
    expect(JSON.parse(sent.get("answers") ?? "")).toMatchObject({ castle: "dragon", hours: 5, weekend: true });

    await calculator.getByRole("button", { name: "Keep to compare" }).click();
    await calculator.getByRole("switch", { name: "On a weekend" }).click();
    const top = await page.evaluate(() => scrollY);
    await calculator.getByRole("button", { name: "Keep to compare" }).click();
    await expect(calculator.locator(".kept-total")).toHaveText(["£341.28", "£284.40"]);
    await page.waitForTimeout(600);
    await expect(calculator.locator(".kept-total").last()).toBeInViewport({ ratio: 1 });
    // Only the counter scrolls, the till stays where it is.
    expect(await page.evaluate(() => scrollY)).toBe(top);
    await picture(page, "app-editor-compare");
    await calculator.getByRole("button", { name: "Use this one: Option A" }).click();
    await expect(display(page)).toHaveText(says("£341.28"));
  });
});

test("the manual lets everything be tried", async ({ page }) => {
  const problems = watch(page);
  await page.goto("/guide/");
  await settle(page);

  const prices = page.locator("#prices");
  await expect(prices.locator(".display output")).toHaveText(["Every piece at the price of its step: £357.00", "Only pieces above a step at its price: £422.00"]);
  await prices.getByLabel("Printed T-shirts, as a number").fill("100");
  await expect(prices.locator(".display output")).toHaveText(["Every piece at the price of its step: £840.00", "Only pieces above a step at its price: £1,255.00"]);
  await prices.scrollIntoViewIfNeeded();
  await picture(page, "app-guide-prices");

  const formulas = page.locator("#formulas");
  const result = (example: string) => formulas.locator(".bench-functions li", { hasText: example }).locator("output");
  await expect(result("weekend(date)")).toHaveText("yes");
  await expect(result("round(hours * 12.5, 5)")).toHaveText("115");
  await formulas.getByLabel("Hours, as a number").fill("8");
  await expect(result("if(hours > 8, 50, 0)")).toHaveText("0");
  await formulas.getByRole("button", { name: "Guests: one less" }).click();
  await expect(result("max(0, guests - 10)")).toHaveText("3");
  await expect(formulas.locator('.bracket[data-level="result"]')).toHaveText("£58.50");
  const own = formulas.getByLabel("Write one yourself");
  await own.scrollIntoViewIfNeeded();
  await picture(page, "app-guide-formulas");
  await own.fill("gusts * 2");
  await expect(formulas.getByRole("alert")).toHaveText("There is no answer called “gusts”. Did you mean “guests”?");

  const conditions = page.locator("#conditions");
  await expect(conditions.locator("li[data-asked]")).toHaveText([/stairs/]);
  await conditions.getByText("Pirate ship").click();
  for (let guests = 14; guests < 21; guests += 1) await conditions.getByRole("button", { name: "Guests: one more" }).click();
  await conditions.getByRole("switch", { name: "Delivery" }).click();
  await expect(conditions.locator("li[data-asked]")).toHaveText([/eye patches/, /second helper/, /longer plank/, /your car/]);
  await conditions.scrollIntoViewIfNeeded();
  await picture(page, "app-guide-conditions");

  const looks = page.locator("#looks");
  const accent = () => looks.locator(".dress-page > div").evaluate((host) => host.shadowRoot?.querySelector<HTMLElement>(".calc")?.style.getPropertyValue("--accent"));
  const before = await accent();
  await looks.locator(".dress-colour").nth(1).click();
  await expect(looks.locator("pre")).toContainText("--calc-accent: #c2134e;");
  await expect.poll(accent).not.toBe(before);
  await looks.scrollIntoViewIfNeeded();
  await picture(page, "app-guide-looks");
  expect(problems).toEqual([]);
});

test("opens the workspace without a wait", async ({ page }) => {
  await page.addInitScript(() => {
    const tasks: number[][] = [];
    Object.assign(window, { longTasks: tasks });
    new PerformanceObserver((list) => {
      for (const { startTime, duration } of list.getEntries()) tasks.push([Math.round(startTime), Math.round(duration)]);
    }).observe({ type: "longtask", buffered: true });
  });
  await page.goto("/editor/");
  const times = await page.evaluate(async () => {
    while (!document.querySelector(".workspace:not([inert])")) await new Promise(requestAnimationFrame);
    const open = performance.now();
    await new Promise((done) => setTimeout(done, 1500));
    const load = (performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming).loadEventEnd;
    const paint = performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? 0;
    return { paint: Math.round(paint), load: Math.round(load), open: Math.round(open), longTasks: (window as unknown as { longTasks: number[][] }).longTasks };
  });
  report("timing", times);
  expect(times.open - times.load).toBeLessThan(2000);
});

test("works on a phone", async ({ page }) => {
  const problems = watch(page);
  await page.setViewportSize(sizes.phone);
  await openEditor(page);
  await expect(page.locator(".project-word")).toBeInViewport({ ratio: 1 });
  await page.getByRole("textbox", { name: "Title", exact: true }).fill("Price your bounce");
  await names(page).nth(1).click();
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await expect(panel(page).getByRole("heading", { level: 2 })).toHaveText("Hours");
  await panel(page).getByLabel("Rate", { exact: true }).fill("20");
  await expect(display(page)).toHaveText(says("£353.28"));
  await picture(page, "app-phone-settings");
  await page.getByRole("tab", { name: "Test" }).click();
  await panel(page).getByRole("button", { name: /^Largest order/ }).click();
  await expect(display(page)).toHaveText(says("£662.40"));
  expect(await panel(page).locator(".receipt input").evaluateAll((list) => list.filter((input) => input.scrollWidth > input.clientWidth).length)).toBe(0);
  await picture(page, "app-phone-test");
  await panel(page).getByRole("button", { name: "Close" }).click();
  await expect(panel(page)).toBeHidden();
  await picture(page, "app-phone-question");
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await kept(page);
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download HTML" }).click()]);
  expect(await textOf(download)).toContain("Price your bounce");
  await page.reload();
  await settle(page);
  await expect(page.getByRole("textbox", { name: "Title", exact: true })).toHaveText("Price your bounce");
  expect(problems).toEqual([]);
});

for (const [width, height] of [
  [1440, 900],
  [1024, 768],
  [768, 1024],
  [390, 844],
  [360, 740],
]) {
  test(`fits ${width} pixels`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await openEditor(page);
    await names(page).nth(2).click();
    expect(await overflow(page)).toEqual([]);
    await picture(page, `app-width-${width}-chosen`);
    if (width <= 900) {
      await page.getByRole("tab", { name: "Look" }).click();
      expect(await overflow(page)).toEqual([]);
      await picture(page, `app-width-${width}-panel`);
    }
    await page.goto("/");
    await settle(page, 1300);
    expect(await overflow(page)).toEqual([]);
    await picture(page, `app-width-${width}-home`);
  });
}

test("keeps the words on the tabs of a phone whole in a long language", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await openEditor(page, "/editor/?lang=ru");
  await expect(page.locator("html")).toHaveAttribute("lang", "ru");
  const lines = await page.locator(".machine-tabs button").evaluateAll((tabs) => {
    const words = ["Вопрос", "Деньги", "Вид", "Посетители", "Проверка"];
    return tabs.map((tab, at) => {
      const text = [...tab.childNodes].find((node): node is Text => node instanceof Text);
      if (!text) return "no word";
      text.data = words[at];
      const range = document.createRange();
      range.selectNodeContents(text);
      return new Set([...range.getClientRects()].map(({ top }) => Math.round(top))).size;
    });
  });
  expect(lines).toEqual([1, 1, 1, 1, 1]);
  // Above the calculator, the key for the projects keeps its picture beside the long word for the preview.
  expect(await page.locator(".project-button").evaluate((key) => Math.round(key.getBoundingClientRect().width))).toBeGreaterThanOrEqual(44);
  expect(await page.locator(".view-button").evaluate((key) => key.scrollWidth - key.clientWidth)).toBeLessThanOrEqual(0);
  // The label of the small display is a short word there, not a long one that is cut off.
  expect(await page.locator(".machine-foot .display-label").evaluateAll((labels) => labels.map((label) => [label.checkVisibility(), label.scrollWidth <= label.clientWidth]))).toEqual([
    [false, true],
    [true, true],
  ]);
  expect(await overflow(page)).toEqual([]);
});

test("ends with its last line, and scrolls only where there is more to see", async ({ page }) => {
  // The browser of these tests hides its scroll bars. On Windows one takes 15 px beside every page.
  for (const [width, height] of [
    [1265, 720],
    [1351, 768],
    [1009, 768],
  ]) {
    await page.setViewportSize({ width, height });
    for (const route of ["/", "/guide/", "/faq/", "/privacy/", "/editor/"]) {
      if (route === "/editor/") await openEditor(page);
      else await page.goto(route);
      await settle(page);
      const found = await page.evaluate(() => {
        const needless: string[] = [];
        const visit = (root: ParentNode) => {
          for (const node of root.querySelectorAll("*")) {
            const { overflowX, overflowY } = getComputedStyle(node);
            const [down, across] = [node.scrollHeight - node.clientHeight, node.scrollWidth - node.clientWidth];
            const rolls = (value: string) => value === "auto" || value === "scroll";
            if (node.clientWidth > 1 && ((rolls(overflowY) && down > 0 && down < 10) || (rolls(overflowX) && across > 0 && across < 20))) needless.push(`${node.className} is ${down} too high and ${across} too wide`);
            if (node.shadowRoot) visit(node.shadowRoot);
          }
        };
        visit(document.body);
        const last = document.querySelector("footer.bottom")?.getBoundingClientRect().bottom ?? 0;
        const strip = Math.round(document.documentElement.scrollHeight - scrollY - last);
        return strip > 1 ? [...needless, `${strip} px of nothing below the footer`] : needless;
      });
      expect(found, `${route} at ${width}`).toEqual([]);
    }
  }
});

test("has the pages and the other design in the menu of a phone", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  for (const lang of ["en", "ru", "ar"]) {
    await openEditor(page, `/editor/?lang=${lang}`);
    await expect(page.locator("html")).toHaveAttribute("lang", lang);
    // The header of a phone has no room for the button.
    await expect(page.locator(".top-tools > .ld-design")).toBeHidden();
    await page.locator(".page-menu-button").click();
    const rows = page.locator(".page-menu a");
    await expect(rows).toHaveCount(5);
    await expect(rows.last()).toHaveAttribute("data-design", "classic");
    await picture(page, `app-menu-${lang}`);
    expect(Math.min(...(await rows.evaluateAll((all) => all.map((row) => row.getBoundingClientRect().height))))).toBeGreaterThanOrEqual(44);
    expect(await overflow(page)).toEqual([]);
    await page.keyboard.press("Escape");
    // The word on the key of the projects is there as a whole, or not at all.
    const word = await page.locator(".project-button").evaluate((button) => {
      const box = button.getBoundingClientRect();
      const text = button.querySelector(".project-word")?.getBoundingClientRect();
      return text && (text.top >= box.bottom - 1 ? "gone" : text.left >= box.left && text.right <= box.right ? "whole" : `${box.left} to ${box.right}, ${text.left} to ${text.right}`);
    });
    expect(["whole", "gone"]).toContain(word);
  }
});

for (const [name, width, height] of [
  ["wide", 1280, 720],
  ["phone", 390, 844],
] as const) {
  test(`has room for long words on a ${name} screen`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    for (const address of ["/", "/guide/", "/faq/", "/privacy/"]) {
      await page.goto(address);
      await settle(page, 1300);
      await lengthen(page);
      expect.soft(await overflow(page), address).toEqual([]);
      expect.soft(await cut(page), address).toEqual([]);
      await picture(page, `app-long-${name}${address.replaceAll("/", "-").replace(/-$/, "") || "-home"}`, address === "/" || address === "/guide/");
    }
    await openEditor(page);
    await names(page).nth(1).click();
    for (const tab of ["Question", "Money", "Look", "Visitors"]) {
      await page.getByRole("tab", { name: new RegExp(`^${tab}`) }).click();
      await expect(page.getByRole("tab", { name: new RegExp(`^${tab}`) })).toHaveAttribute("aria-selected", "true");
      await lengthen(page);
      expect.soft(await overflow(page), tab).toEqual([]);
      expect.soft(await cut(page), tab).toEqual([]);
      await picture(page, `app-long-${name}-${tab.toLowerCase()}`);
    }
  });

  test(`turns around for Arabic on a ${name} screen`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    for (const [address, place] of [
      ["/?lang=ar", ".till"],
      ["/guide/?lang=ar", "#formulas"],
    ]) {
      await page.goto(address);
      await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
      await settle(page, 1300);
      expect(await overflow(page)).toEqual([]);
      await page.locator(place).scrollIntoViewIfNeeded();
      await picture(page, `app-arabic-${name}-${place.slice(1)}`);
    }
    await openEditor(page, "/editor/?lang=ar");
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await page.locator(".editable[slot='name:hours']").click();
    expect(await overflow(page)).toEqual([]);
    await picture(page, `app-arabic-${name}-editor`);
  });
}

for (const [name, tab] of [
  ["money", "Money"],
  ["look", "Look"],
] as const) {
  test(`has a ${name} panel for the night`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await openEditor(page, "/editor/?template=move");
    await names(page).nth(1).click();
    if (name === "money") await picture(page, "app-dark-question");
    await page.getByRole("tab", { name: tab }).click();
    await picture(page, `app-dark-${name}`);
  });
}

// Every page is checked as it opens. These two go through what comes up while working, and through every look on every ground.
for (const theme of ["light", "dark"] as const) {
  test(`can be read in every state in ${theme}`, async ({ page }) => {
    test.setTimeout(180_000);
    await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });
    const found: string[] = [];
    const check = async (state: string) => {
      found.push(...(await faults(page, state)));
    };
    const turnTo = (name: string) => page.getByRole("tab", { name, exact: true }).click();

    await openEditor(page);
    await names(page).nth(3).click();
    await check("a question");
    await panel(page).getByRole("textbox", { name: "Formula" }).fill("30 + rate * childs");
    await check("a mistake");
    await page.getByRole("button", { name: "Undo", exact: true }).click();
    await panel(page).getByRole("textbox", { name: "Formula" }).fill("min(children * 1,5, 80)");
    await check("a doubt");
    await page.getByRole("button", { name: "Undo", exact: true }).click();
    await page.locator(".tools-add").nth(1).click();
    await check("kinds of questions");
    await page.keyboard.press("Escape");
    await names(page).nth(1).click();
    await panel(page).getByText("Volume", { exact: true }).click();
    await check("volume prices");
    await turnTo("Money");
    await panel(page).getByRole("button", { name: "Add a percentage" }).click();
    await check("money");
    await turnTo("Visitors");
    await panel(page).getByText("With a form").click();
    await panel(page).getByLabel("Address that receives the form").fill("https://forms.example/bounce");
    const calculator = page.locator(".sheet");
    await calculator.getByRole("button", { name: "Request a quote" }).click();
    await calculator.getByRole("button", { name: "Keep to compare" }).click();
    await calculator.getByRole("switch", { name: "On a weekend" }).click();
    await calculator.getByRole("button", { name: "Keep to compare" }).click();
    await check("visitors");
    await page.locator(".project-button").click();
    await check("projects");
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Embed", exact: true }).click();
    await check("embed code");
    await page.keyboard.press("Escape");
    await kept(page);

    await page.setViewportSize(sizes.phone);
    await openEditor(page);
    await names(page).nth(1).click();
    await check("a question on a phone");
    await page.getByRole("button", { name: "Settings", exact: true }).click();
    await check("settings on a phone");
    await turnTo("Test");
    await check("test orders on a phone");
    expect(found).toEqual([]);
  });

  test(`can be read in every look in ${theme}`, async ({ page, context }) => {
    test.setTimeout(180_000);
    await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });
    const found: string[] = [];
    const press = (name: string) => panel(page).getByText(name, { exact: true }).click();

    await openEditor(page);
    await page.getByRole("tab", { name: "Look", exact: true }).click();
    for (const look of ["Like the page", "Classic", "Counter", "Night", "Poster", "Sketch"]) {
      await press(look);
      for (const [ground, ...colours] of [
        ["White", "rgb(255 255 255)", "rgb(42 35 80)"],
        ["Dark", "rgb(38 34 53)", "rgb(196 231 184)"],
        ["Yellow", "rgb(255 210 63)", "rgb(42 35 80)"],
      ]) {
        await press(ground);
        if (look === "Like the page") expect(await dress(page.locator(".canvas")), ground).toEqual(colours);
        found.push(...(await faults(page, `${look} on ${ground}`, ".sheet")));
      }
    }
    await picture(page, `app-${theme}-sketch-on-yellow`);
    await press("Night");
    await picture(page, `app-${theme}-night-on-yellow`);
    await press("Counter");
    await press("Dark");
    await picture(page, `app-${theme}-counter-on-dark`);

    await press("Like the page");
    const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download HTML" }).click()]);
    const { site } = await elsewhere(context, await textOf(download));
    await site.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });
    found.push(...(await faults(site, "the exported page")));

    await page.goto("/");
    await settle(page);
    for (const [shop, ...colours] of [
      ["After Dark Inflatables", "rgb(12 21 19)", "rgb(200 240 75)"],
      ["Wobbly Towers", "rgb(255 216 74)", "rgb(184 16 74)"],
      ["Bounce & Sons", "rgb(255 255 255)", "rgb(11 95 165)"],
    ]) {
      await page.getByRole("tab", { name: shop }).click();
      expect(await dress(page.locator(".site-calculator")), shop).toEqual(colours);
      found.push(...(await faults(page, shop)));
    }
    await page.getByRole("textbox", { name: "Write it your way" }).fill("rate * roundup(childen / 12)");
    found.push(...(await faults(page, "a mistake on the home page")));

    await page.goto("/guide/");
    await settle(page);
    await page.locator("#formulas").getByLabel("Write one yourself").fill("gusts * 2");
    await page.locator("#conditions").getByText("Pirate ship").click();
    await page.locator("#conditions").getByRole("switch", { name: "Delivery" }).click();
    found.push(...(await faults(page, "the manual in use")));
    expect(found).toEqual([]);
  });
}
