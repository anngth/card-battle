import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { test } from "node:test";
import { chromium } from "playwright";

test("two new players can register, save decks and complete a ranked match", { timeout: 90000 }, async (t) => {
  assert(process.env.TEST_BROWSER_ORIGIN, "Set TEST_BROWSER_ORIGIN for a disposable local deployment");
  const origin = new URL(process.env.TEST_BROWSER_ORIGIN);
  assert(
    ["http:", "https:"].includes(origin.protocol) && ["localhost", "127.0.0.1"].includes(origin.hostname),
    "Use a local test deployment",
  );

  const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL });
  t.after(() => browser.close());
  const first = await browser.newPage();
  const second = await browser.newPage();
  const id = randomBytes(4).toString("hex");

  await runOnboarding(first, origin, `wei_${id}`, "Wei", "Opening Wei");
  await runOnboarding(second, origin, `wu_${id}`, "Wu", "Opening Wu");

  await first.getByRole("link", { name: "Battle", exact: true }).click();
  await second.getByRole("link", { name: "Battle", exact: true }).click();
  await first.getByText("Opening Wei edited", { exact: true }).click();
  await second.getByText("Opening Wu edited", { exact: true }).click();

  const matchmaking = first.getByRole("button", { name: "Find Match" });
  await matchmaking.click();
  await first.getByRole("button", { name: "Cancel" }).click();
  await matchmaking.click();
  await second.getByRole("button", { name: "Find Match" }).click();

  await Promise.all([first, second].map((page) =>
    page.getByText("Your Hand", { exact: true }).waitFor({ state: "visible", timeout: 10000 })
  ));
  const active = await first.getByText("YOUR TURN", { exact: true }).isVisible() ? first : second;
  const waiting = active === first ? second : first;
  await active.getByRole("heading", { name: "Frontier Scout", exact: true }).first().click();
  const board = active.getByRole("group", { name: "Your board" });
  await board.getByRole("heading", { name: "Frontier Scout", exact: true }).click();
  await assertIllustration(active, "frontier-scout", board);
  await active.getByRole("button", { name: "Attack opponent" }).click();
  await waiting.getByText("❤️ 28", { exact: true }).waitFor({ state: "visible", timeout: 10000 });
  await active.getByRole("button", { name: "End Turn" }).click();
  await waiting.getByText("YOUR TURN", { exact: true }).waitFor({ state: "visible", timeout: 10000 });

  const dialogs = Promise.all([
    active.waitForEvent("dialog", { timeout: 10000 }),
    waiting.waitForEvent("dialog", { timeout: 10000 }),
  ]);
  await waiting.getByRole("button", { name: "Surrender" }).click();
  const [winner, loser] = await dialogs;
  assert.match(winner.message(), /Winner: You/);
  assert.match(loser.message(), /Winner: Opponent/);
  await Promise.all([winner.accept(), loser.accept()]);
  await first.getByRole("heading", { name: "Battle Arena" }).waitFor({ state: "visible", timeout: 10000 });
});

async function runOnboarding(page, origin, username, faction, deckName) {
  await page.goto(new URL("/register", origin).href);
  await page.getByLabel("Username").fill(username);
  await page.getByLabel("Email").fill(`${username}@example.com`);
  await page.getByLabel("Password").fill("browser-test-password");
  await page.getByRole("button", { name: new RegExp(`^${faction}`) }).click();
  await page.getByRole("button", { name: "Register" }).click();

  await page.getByRole("link", { name: "Collection", exact: true }).click();
  await page.getByText("Village Militia", { exact: true }).waitFor({ state: "visible", timeout: 10000 });
  await assertIllustration(page, "village-militia");
  await page.getByRole("link", { name: "Deck Builder", exact: true }).click();
  await page.getByRole("button", { name: "+ New", exact: true }).click();
  await page.getByLabel("Deck Name").fill(deckName);
  const firstCopies = page.getByRole("button", { name: "Add (0/2)", exact: true });
  await firstCopies.first().waitFor({ state: "visible", timeout: 10000 });
  assert.ok(await firstCopies.count() >= 10);
  const scout = page.getByText("Frontier Scout", { exact: true }).locator("xpath=../..");
  await assertIllustration(page, "frontier-scout", scout);
  await scout.getByRole("button", { name: "Add (0/2)", exact: true }).click();
  await scout.getByRole("button", { name: "Add (1/2)", exact: true }).click();
  for (let i = 0; i < 9; i++) {
    await firstCopies.first().click();
    await page.getByRole("button", { name: "Add (1/2)", exact: true }).click();
  }
  const save = page.getByRole("button", { name: "Save", exact: true });
  await save.click();
  await page.getByText(deckName, { exact: true }).click();
  await page.getByLabel("Deck Name").fill(`${deckName} edited`);
  await save.click();
  await page.getByText(`${deckName} edited`, { exact: true }).waitFor({ state: "visible", timeout: 10000 });
  await page.reload();
  await page.getByText(`${deckName} edited`, { exact: true }).waitFor({ state: "visible", timeout: 10000 });
}

async function assertIllustration(page, symbol, context = page) {
  const art = context.locator(`svg use[href$="#${symbol}"]`).first();
  const node = await art.elementHandle({ timeout: 10000 });
  await page.waitForFunction((element) => element.getBBox().width > 0, node, { timeout: 10000 });
}
