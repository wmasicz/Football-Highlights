import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "msedge",
  args: ["--disable-gpu"],
});
try {
  const page = await browser.newPage();
  await page.goto("http://127.0.0.1:5173/");
  const cards = page.locator(".card");
  await cards.first().waitFor();
  const total = await cards.count();
  assert.equal(await page.locator("main > [role=status]").count(), 0);
  const dimensions = () =>
    cards.evaluateAll((nodes) => [
      ...new Set(nodes.map((el) => el.offsetWidth + "x" + el.offsetHeight)),
    ]);
  const size = await dimensions();
  assert.equal(size.length, 1);
  const dates = await cards
    .locator("time")
    .evaluateAll((nodes) => nodes.map((el) => el.dateTime));
  assert.equal(dates.length, total);
  assert(dates.every(Boolean));
  assert.deepEqual(dates, [...dates].sort().reverse());
  assert(
    await cards.evaluateAll((nodes) =>
      nodes.every(
        (el) =>
          Math.abs(
            el.querySelector("time").getBoundingClientRect().left -
              el.querySelector("strong").getBoundingClientRect().left,
          ) < 1,
      ),
    ),
  );
  const domestic = page.getByRole("group", { name: "Domestic leagues" });
  const european = page.getByRole("group", { name: "European competitions" });
  const start = (await european.boundingBox()).x;
  await domestic.getByRole("button", { name: "Ekstraklasa" }).click();
  await page.waitForFunction(() =>
    document.querySelector(".league-row[data-left]"),
  );
  assert.deepEqual(await dimensions(), size);
  assert.equal((await european.boundingBox()).x, start);
  await page.waitForFunction(() => {
    const label = document.querySelector(
      ".league-row [aria-pressed=true] .league-name",
    );
    return label.offsetWidth === label.firstElementChild.offsetWidth;
  });
  await domestic.hover();
  await page.mouse.wheel(0, -500);
  await page.waitForFunction(() =>
    document.querySelector(".league-row[data-right]:not([data-left])"),
  );
  await domestic.getByRole("button", { name: "All", exact: true }).click();
  assert.equal(await page.locator("select,input").count(), 1);
  assert.equal(await page.locator("html").getAttribute("lang"), "en");
  const leagueSelect = page.getByLabel("League", { exact: true });
  const expected = [
    "Premier League",
    "La Liga",
    "Bundesliga",
    "Serie A",
    "Ligue 1",
    "Ekstraklasa",
    "Champions League",
    "Europa League",
    "Conference League",
  ];
  assert.deepEqual(await leagueSelect.locator("button").allTextContents(), [
    "All",
    ...expected,
  ]);
  for (const league of expected) {
    const chip = leagueSelect.getByRole("button", {
      name: league,
      exact: true,
    });
    await chip.click();
    assert.equal(await chip.getAttribute("aria-pressed"), "true");
    const labels = await cards.locator("small").allTextContents();
    assert(labels.length > 0 && labels.every((label) => label === league));
    console.log(league, labels.length);
  }
  assert((await cards.count()) > 0);
  await page.getByRole("combobox").fill("zzzzz");
  assert.equal(await cards.count(), 0);
  assert.match(await page.getByRole("status").innerText(), /No matches found/);
  await page.getByRole("combobox").clear();
  await leagueSelect.getByRole("button", { name: "All", exact: true }).click();
  assert.equal(await cards.count(), total);
  assert(
    await leagueSelect
      .locator("img")
      .evaluateAll(
        (images) =>
          images.length === 9 && images.every((img) => img.naturalWidth > 0),
      ),
  );
  await leagueSelect.getByRole("button", { name: "Bundesliga" }).click();
  const search = page.getByRole("combobox");
  await search.fill("Barca");
  await page.getByRole("option", { name: "Barcelona" }).click();
  assert((await cards.count()) > 0);
  assert.equal(
    await leagueSelect
      .getByText("All", { exact: true })
      .getAttribute("aria-pressed"),
    "true",
  );
  assert.equal(await page.locator("main > [role=status]").count(), 0);
  await leagueSelect.getByRole("button", { name: "La Liga" }).click();
  assert(
    (await cards.locator("small").allTextContents()).every(
      (l) => l === "La Liga",
    ),
  );
  await page.getByRole("button", { name: "Clear search" }).click();
  assert.equal(
    await leagueSelect
      .getByRole("button", { name: "Bundesliga" })
      .getAttribute("aria-pressed"),
    "true",
  );
  await leagueSelect.getByText("All", { exact: true }).click();
  await page.setViewportSize({ width: 1080, height: 820 });
  await leagueSelect.getByRole("button", { name: "Conference League" }).click();
  await page.waitForTimeout(380);
  assert(
    await leagueSelect
      .locator("[aria-pressed=true] .league-name")
      .evaluate((el) => el.offsetWidth > 80),
  );
  assert(
    await page
      .locator(".toolbar")
      .evaluate((el) => el.scrollWidth === el.clientWidth),
  );
  await page.emulateMedia({ reducedMotion: "reduce" });
  await leagueSelect.getByRole("button", { name: "All", exact: true }).click();
  assert(
    await leagueSelect
      .locator(".league-name")
      .evaluateAll((els) => els.every((el) => !el.offsetWidth)),
  );
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.evaluate(() => window.scrollTo(0, 500));
  assert(
    await page
      .locator(".toolbar")
      .evaluate((el) => el.getBoundingClientRect().top === 0),
  );
  await page.evaluate(() => window.scrollTo(0, 0));
  for (const width of [375, 1280]) {
    await page.setViewportSize({ width, height: 820 });
    if (width === 375) {
      await page.locator(".competition-toggle").click();
      await leagueSelect.getByText("Ligue 1").click();
      await page.locator(".competition-toggle").click();
      assert(
        await leagueSelect.evaluate((el) => el.scrollWidth === el.clientWidth),
      );
      await leagueSelect.getByText("All", { exact: true }).click();
    }
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  }
  await page
    .getByRole("button", { name: /Play Bayern Munich vs Borussia Dortmund/ })
    .click();
  const player = page.frameLocator("dialog iframe");
  await player
    .locator("video")
    .first()
    .waitFor({ state: "attached", timeout: 12000 });
  await page
    .locator(".feedback")
    .waitFor({ state: "detached", timeout: 18000 });
  await page.frames()[1].waitForFunction(
    () => {
      const v = document.querySelector("video");
      return (
        v &&
        !v.paused &&
        v.currentTime > 1 &&
        v.getVideoPlaybackQuality().totalVideoFrames > 10 &&
        !document.querySelector(".ad-showing")
      );
    },
    null,
    { timeout: 15000 },
  );
  assert.equal(page.context().pages().length, 1);
  await page.getByLabel("Close player").click();
  await page.locator("iframe").waitFor({ state: "detached" });
  await page.route(
    /^https:\/\/www\.youtube(?:-nocookie)?\.com\/embed\//,
    (route) => route.abort(),
  );
  const { default: videos } = await import("./src/catalogue.json", {
    with: { type: "json" },
  });
  const derby = videos.find(
    (m) => m.title === "Bayern Munich vs Borussia Dortmund",
  );
  const linkId = derby.alternatives?.[0] ?? derby.id;
  await page.goto("http://127.0.0.1:5173/#match/" + linkId);
  await page.reload();
  await page.getByRole("button", { name: "Retry" }).waitFor({ timeout: 18000 });
  assert.equal(
    await page.getByLabel("Match address").inputValue(),
    "http://127.0.0.1:5173/#match/" + derby.id,
  );
  await page.unroute(/^https:\/\/www\.youtube(?:-nocookie)?\.com\/embed\//);
  await page.getByRole("button", { name: "Retry" }).click();
  await page
    .locator(".feedback")
    .waitFor({ state: "detached", timeout: 18000 });
  await page.getByLabel("Close player").click();
  const multi = videos.find((m) => m.alternatives?.length);
  if (multi) {
    await page.evaluate(() => {
      window.YT.Player = class {
        constructor(el, { events }) {
          queueMicrotask(() => events.onError({ data: 101 }));
        }
        destroy() {}
      };
    });
    await page
      .getByRole("button", { name: "Play " + multi.title, exact: true })
      .click();
    await page
      .getByText("The video provider could not play", { exact: false })
      .waitFor({ timeout: 5000 });
    assert(
      (await page.locator("dialog iframe").getAttribute("src")).includes(
        multi.alternatives.at(-1),
      ),
    );
  }
  console.log(
    "Passed: filters, layout, embedded playback and close.",
    total,
    "matches",
  );
} finally {
  await browser.close();
}
