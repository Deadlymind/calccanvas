// What goes from one design to the other, and what people have put on their websites with either of them.
// Runs with both designs behind the real web server.
import { readFileSync } from "node:fs";
import { type BrowserContext, type Download, expect, type Page, test } from "@playwright/test";
import { button, listen, open, shows, stored } from "./both/steps";

const textOf = async (download: Download) => readFileSync(await download.path(), "utf8");
const shoot = (page: Page, name: string) => page.screenshot({ path: `../.shots/classic-${name}.jpg`, type: "jpeg", quality: 82 });
/** The calculator as the classic design shows it beside its settings. */
const trial = (page: Page) => page.frameLocator("iframe[name='calccanvas-preview']");
const display = (page: Page) => page.locator(".display output").first();
const title = (page: Page) => page.getByRole("textbox", { name: "Title", exact: true });

async function save(page: Page, name: string): Promise<string> {
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name, exact: true }).click()]);
  return textOf(download);
}

test("a calculator from the classic design goes on in the new one", async ({ page, context }) => {
  const faults = listen(page);
  // Three hours at 99.99, 15 photos at 12 and 180 for every shoot are 659.97. Less 10 percent, and with 19 percent of tax.
  await open(page, "/editor/", "classic");
  await page.getByLabel("Unit price").fill("99.99");
  await page.getByLabel("Starting value").fill("3");
  await page.getByRole("button", { name: "Rules" }).click();
  await page.getByLabel("Discount threshold").fill("0");
  await page.getByLabel("Tax (%)").fill("19");
  await page.getByLabel("Deposit (%)").fill("33");
  await page.getByRole("button", { name: "Style" }).click();
  await page.getByLabel("Widget title").fill("A day by the sea");
  await expect(trial(page).locator("#total")).toHaveText("$706.82");
  await expect(trial(page).locator("#deposit")).toHaveText("$233.25");
  await expect(trial(page).locator("#balance")).toHaveText("$473.57");
  await shoot(page, "1-made");
  const project = await save(page, "Save");
  await page.waitForTimeout(1500);
  expect(await stored(page), "the classic design keeps nothing in the browser").toEqual({});

  // What is open there stays open, because the button opens a tab of its own.
  const opened = context.waitForEvent("page");
  await button(page, "classic").filter({ visible: true }).first().click();
  const beside = await opened;
  const faultsBeside = listen(beside);
  await shows(beside, "new");
  await expect(page.getByLabel("Widget title")).toHaveValue("A day by the sea");

  // Its file opens here, with the same sums.
  await expect(beside.locator(".workspace:not([inert])")).toBeVisible();
  const chooser = beside.waitForEvent("filechooser");
  await beside.evaluate(() => undefined);
  await beside.keyboard.press("ControlOrMeta+o");
  await (await chooser).setFiles({ name: "calculator.json", mimeType: "application/json", buffer: Buffer.from(project) });
  await expect(title(beside)).toHaveText("A day by the sea");
  await expect(display(beside)).toHaveText("Estimated total: $706.82");
  const sheet = beside.locator(".sheet .bill");
  await expect(sheet).toContainText("$233.25");
  await expect(sheet).toContainText("$473.57");
  await expect(beside.locator(".saved")).toHaveText("Saved in this browser");
  await shoot(beside, "2-opened");
  const mine = await stored(beside);
  expect(Object.keys(mine)).not.toEqual([]);

  // Somebody works in the classic design again. What was made here stays as it is, and is open the next time.
  await open(beside, "/editor/", "classic");
  await beside.getByLabel("Unit price").fill("1");
  await expect(trial(beside).locator("#total")).not.toHaveText("$860.00");
  await beside.waitForTimeout(1500);
  expect(await stored(beside)).toEqual(mine);
  await open(beside, "/editor/", "new");
  await expect(title(beside)).toHaveText("A day by the sea");
  await expect(display(beside)).toHaveText("Estimated total: $706.82");

  // Its first tab has forgotten everything as soon as it is loaded again: that is why the button does not leave it.
  await page.reload();
  await shows(page, "new");
  await open(page, "/editor/", "classic");
  await expect(trial(page).locator("h1")).toHaveText("Plan your shoot");
  expect([...faults, ...faultsBeside]).toEqual([]);
});

/** Another website, seen by somebody who has never been here. It can reach nothing but itself. */
async function website(visitor: BrowserContext, html: string): Promise<{ site: Page; asked: string[]; faults: string[] }> {
  const site = await visitor.newPage();
  const asked: string[] = [];
  const faults = listen(site);
  await site.route("**/*", (route) => {
    const { hostname, pathname } = new URL(route.request().url());
    if (hostname !== "bounce.example") {
      asked.push(route.request().url());
      return route.abort();
    }
    return pathname === "/" ? route.fulfill({ contentType: "text/html; charset=utf-8", body: html.startsWith("<!doctype") ? html : `<!doctype html><title>Bounce</title>${html}` }) : route.fulfill({ status: 204 });
  });
  await site.goto("https://bounce.example/");
  return { site, asked, faults };
}

test("calculators on other websites need neither this one nor its cookie", async ({ page, browser }) => {
  // Every way there is to put a calculator on a website, in both designs.
  await open(page, "/editor/", "classic");
  const classicPage = await save(page, "Download HTML");
  await page.getByRole("button", { name: "Embed", exact: true }).click();
  const classicFrame = await page.getByLabel("Embed code").inputValue();
  await open(page, "/editor/", "new");
  await expect(page.locator(".workspace:not([inert])")).toBeVisible();
  const newPage = await save(page, "Download HTML");
  await page.getByRole("button", { name: "Embed", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Put it on your website" });
  const newCode = await dialog.getByLabel("Embed code").inputValue();
  await dialog.getByText("Sealed frame").click();
  await expect(dialog.getByLabel("Embed code")).toHaveValue(/^<iframe/);
  const newFrame = await dialog.getByLabel("Embed code").inputValue();
  for (const html of [classicPage, classicFrame, newPage, newCode, newFrame]) expect(html, "no address of this app").not.toContain("deadlymind");

  const visitor = await browser.newContext({ locale: "en-US" });
  for (const [name, html, framed] of [
    ["the page", classicPage, false],
    ["the frame", classicFrame, true],
  ] as const) {
    const { site, asked, faults } = await website(visitor, html);
    const calculator = framed ? site.frameLocator("iframe") : site;
    // 4 hours at 125, 15 photos at 12 and 180 for every shoot.
    await expect(calculator.locator("#total"), `${name} of the classic design`).toHaveText("$860.00");
    await calculator.getByLabel("48-hour turnaround").check();
    await expect(calculator.locator("#total")).toHaveText("$980.00");
    if (framed) await shoot(site, "3-frame-classic");
    expect([...asked, ...faults], `${name} of the classic design`).toEqual([]);
    await site.close();
  }
  for (const [name, html, framed] of [
    ["the page", newPage, false],
    ["the code", newCode, false],
    ["the frame", newFrame, true],
  ] as const) {
    const { site, asked, faults } = await website(visitor, html);
    const calculator = framed ? site.frameLocator("iframe") : site;
    await expect(calculator.locator(".total-sum"), `${name} of the new design`).toHaveText("£341.28");
    // Without the weekend the fifth of 284.40 goes.
    await calculator.getByRole("switch", { name: "On a weekend" }).click();
    await expect(calculator.locator(".total-sum")).toHaveText("£284.40");
    if (framed) await shoot(site, "4-frame-new");
    expect([...asked, ...faults], `${name} of the new design`).toEqual([]);
    await site.close();
  }
  expect(await visitor.cookies()).toEqual([]);
  await visitor.close();
});
