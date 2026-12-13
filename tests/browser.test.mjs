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
  const cheapNames = /^(Frontier Scout|Village Militia)$/;
  const cheap = active.getByRole("heading", { name: cheapNames }).first();
  const playedName = await cheap.innerText();
  await cheap.click();
  const board = active.getByRole("group", { name: "Your board" });
  const picked = board.getByRole("heading", { name: playedName, exact: true });
  await picked.waitFor();
  await assertIllustration(active, playedName === "Frontier Scout" ? "frontier-scout" : "village-militia", board);
  await active.getByRole("button", { name: "End Turn" }).click();
  await waiting.getByText("YOUR TURN", { exact: true }).waitFor();
  await waiting.getByRole("button", { name: "End Turn" }).click();
  await active.getByText("YOUR TURN", { exact: true }).waitFor();
  await picked.click();
  await active.getByRole("button", { name: "Attack opponent" }).click();
  await waiting.getByText(playedName === "Frontier Scout" ? "❤️ 28" : "❤️ 29", { exact: true }).waitFor();
  await waiting.getByRole("button", { name: "Surrender" }).click();
  const winner = active.getByRole("dialog", { name: "Battle ended" });
  const loser = waiting.getByRole("dialog", { name: "Battle ended" });
  await winner.getByText("Winner: You", { exact: true }).waitFor();
  await loser.getByText("Winner: Opponent", { exact: true }).waitFor();
  await Promise.all([winner, loser].map((dialog) => dialog.getByRole("button", { name: "Close" }).click()));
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
  await page.getByLabel("Search cards").fill("Village Militia");
  await page.getByRole("button", { name: /^Village Militia/ }).click();
  await page.getByRole("dialog", { name: "Village Militia" }).getByRole("button", { name: "Close" }).click();
  await page.getByRole("button", { name: "Clear filters" }).click();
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
  await page.getByText(`${deckName} edited`, { exact: true }).click();
  await page.getByLabel("Deck Name").fill("Unsaved draft");
  await page.getByRole("link", { name: "Home", exact: true }).click();
  const unsaved = page.getByRole("dialog", { name: "Leave without saving?" });
  await unsaved.getByRole("button", { name: "Keep editing" }).click();
  assert.equal(await page.getByLabel("Deck Name").inputValue(), "Unsaved draft");
  await page.getByRole("link", { name: "Home", exact: true }).click();
  await unsaved.getByRole("button", { name: "Discard and leave" }).click();
  await page.getByRole("heading", { name: /^Three Kingdoms/ }).waitFor();
}

test("a new player can practice against the computer on a narrow screen", { timeout: 90000 }, async (t) => {
  const origin = new URL(process.env.TEST_BROWSER_ORIGIN);
  assert(["http:", "https:"].includes(origin.protocol) && ["localhost", "127.0.0.1"].includes(origin.hostname),
    "Use a local test deployment");
  const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 360, height: 640 }, hasTouch: true, isMobile: true, reducedMotion: "reduce" });
  const username = `solo_${randomBytes(4).toString("hex")}`;

  await page.goto(new URL("/register", origin).href);
  await page.getByLabel("Username").fill(username);
  await page.getByLabel("Email").fill(`${username}@example.com`);
  await page.getByLabel("Password").fill("browser-test-password");
  await page.getByRole("button", { name: /^Wu/ }).tap();
  await page.getByRole("button", { name: "Register" }).tap();
  await page.getByRole("link", { name: "Play vs. Computer" }).tap();
  await page.getByRole("radio", { name: /Wu Starter/ }).waitFor();
  await page.getByRole("button", { name: "Start match" }).tap();
  await page.getByRole("heading", { name: "Practice battlefield" }).waitFor();
  assert.equal(await page.locator("html").evaluate((root) => root.scrollWidth <= root.clientWidth), true);

  const hand = page.getByRole("region", { name: "Your hand" });
  const play = page.getByRole("button", { name: /^Play card/ });
  const endTurn = page.getByRole("button", { name: "End turn" });
  let deployed = false;
  for (let attempt = 0; attempt < 7 && !deployed; attempt++) {
    const cards = hand.getByRole("button").filter({ has: page.locator("[data-card-art]") });
    for (const card of await cards.all()) {
      await card.tap();
      if (await play.isVisible()) {
        await play.press("Enter");
        await page.getByRole("region", { name: "Your commander and board" }).getByRole("button").first().waitFor();
        deployed = true;
        break;
      }
    }
    if (!deployed) {
      const response = page.waitForResponse((item) => new URL(item.url()).pathname === "/api/v1/practice/move");
      await endTurn.tap();
      assert.equal((await response).ok(), true);
      await endTurn.waitFor({ state: "visible" });
    }
  }
  assert.ok(deployed, "A starter should provide a unit to deploy.");

  const nextTurn = page.waitForResponse((item) => new URL(item.url()).pathname === "/api/v1/practice/move");
  await endTurn.press("Enter");
  assert.equal((await nextTurn).ok(), true);
  await page.reload();
  await page.getByRole("heading", { name: "Practice battlefield" }).waitFor();
  await page.getByRole("button", { name: "Surrender", exact: true }).tap();
  await page.getByRole("button", { name: "Confirm surrender" }).tap();
  await page.getByRole("heading", { name: "Defeat" }).waitFor();
  await page.getByRole("button", { name: "Play again" }).tap();
  await page.getByRole("button", { name: "End turn" }).waitFor();
  assert.equal(await page.getByRole("heading", { name: "Defeat" }).count(), 0);
});

test("a full board keeps controls reachable and a target requires confirmation", { timeout: 45000 }, async (t) => {
  const origin = new URL(process.env.TEST_BROWSER_ORIGIN);
  assert(["http:", "https:"].includes(origin.protocol) && ["localhost", "127.0.0.1"].includes(origin.hostname),
    "Use a local test deployment");
  const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 360, height: 640 }, hasTouch: true, isMobile: true, reducedMotion: "reduce" });
  const id = (number) => `00000000-0000-4000-8000-${String(number).padStart(12, "0")}`;
  const card = (number, name, faction, options = {}) => ({
    id: id(number), name, faction, type: "Soldier", attack: 3, defense: 1, health: 3, maxHealth: 4,
    energyCost: 2, ready: true, guard: false, description: "", ...options,
  });
  const own = Array.from({ length: 6 }, (_, index) => card(index + 1, index === 0 ? "Wu Scout" : `Ally ${index}`, "Wu"));
  const foes = Array.from({ length: 6 }, (_, index) => card(index + 11,
    index === 0 ? "Shu Guardian" : `Foe ${index}`, "Shu", { guard: index === 0 }));
  const snapshot = {
    id: id(100), revision: 1, round: 4, active: "player", result: null, deckId: id(99), deckName: "Wu Starter",
    player: { name: "You", faction: "Wu", health: 30, energy: 4, board: own, handCount: 7, deckCount: 5, discardCount: 2, shortages: 0 },
    bot: { name: "Shu commander", faction: "Shu", health: 25, energy: 0, board: foes, handCount: 4, deckCount: 9, discardCount: 1, shortages: 0 },
    hand: Array.from({ length: 7 }, (_, index) => card(index + 30, `Hand card with a long name ${index}`, "Neutral")),
    choices: [{ kind: "attack", cardId: own[0].id, targetId: foes[0].id }],
    log: ["Shu commander played Shu Guardian.", "Round 4 · Your turn."],
  };
  await page.addInitScript(({ userId }) => {
    globalThis.localStorage.setItem("auth-storage", JSON.stringify({
      version: 0, state: {
        user: { id: userId, username: "fixture", email: "fixture@example.test", level: 1, rating: 1000, faction: "Wu" },
        accessToken: "fixture", refreshToken: "fixture", isAuthenticated: true,
      },
    }));
  }, { userId: id(120) });
  let requests = 0;
  let observedMove;
  await page.route("**/api/v1/**", (route) => {
    const pathname = new URL(route.request().url()).pathname.replace(/\/$/, "");
    if (pathname.endsWith("/practice/move")) {
      requests++;
      observedMove = route.request().postDataJSON();
      snapshot.revision++;
      return route.fulfill({ status: 409, json: { error: "stale" } });
    }
    return route.fulfill({ json: { match: snapshot } });
  });

  await page.goto(new URL("/practice", origin).href);
  const end = page.getByRole("button", { name: "End turn" });
  await end.waitFor();
  for (const viewport of [{ width: 360, height: 640 }, { width: 390, height: 844 }, { width: 768, height: 1024 }, { width: 1280, height: 720 }]) {
    await page.setViewportSize(viewport);
    const box = await end.boundingBox();
    assert.ok(box && box.y >= 0 && box.y + box.height <= viewport.height);
    assert.ok(box.width >= 44 && box.height >= 44);
    assert.equal(await page.locator("html").evaluate((root) => root.scrollWidth <= root.clientWidth), true);
  }
  await page.setViewportSize({ width: 360, height: 640 });
  const unit = page.getByRole("button", { name: /^Wu Scout/ });
  await unit.tap();
  assert.equal(await page.getByRole("button", { name: "Target commander" }).count(), 0);
  await page.getByRole("button", { name: /Target · Shu Guardian/ }).tap();
  await page.getByRole("button", { name: "Confirm attack" }).waitFor();
  assert.equal(requests, 0);
  await page.keyboard.press("Escape");
  assert.equal(await page.getByRole("button", { name: "Confirm attack" }).count(), 0);
  assert.equal(await unit.evaluate((button) => button === button.ownerDocument.activeElement), true);
  await unit.press("Enter");
  await page.getByRole("button", { name: /Target · Shu Guardian/ }).press("Enter");
  await page.getByRole("button", { name: "Confirm attack" }).press("Enter");
  await page.getByText("The board has changed. Choose your move again.").waitFor();
  assert.equal(requests, 1);
  assert.deepEqual(observedMove.move, { kind: "attack", cardId: own[0].id, targetId: foes[0].id });
  assert.equal(await page.getByRole("button", { name: "Confirm attack" }).count(), 0);
});

async function assertIllustration(page, symbol, context = page) {
  const art = context.locator(`img[data-card-art="${symbol}"]`).first();
  await art.scrollIntoViewIfNeeded({ timeout: 10000 });
  const node = await art.elementHandle({ timeout: 10000 });
  await page.waitForFunction((element) => element.complete && element.naturalWidth === 640 && element.naturalHeight === 960, node, { timeout: 10000 });
}
