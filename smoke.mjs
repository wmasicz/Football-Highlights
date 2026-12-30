import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "msedge" });
try {
  const page = await browser.newPage();
  await page.goto("http://127.0.0.1:5173/");
  const cards = page.locator(".card");
  await cards.first().waitFor();
  const total = await cards.count();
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
    "Primeira Liga",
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
  await page.getByRole("searchbox").fill("zzzzz");
  assert.equal(await cards.count(), 0);
  await page.getByRole("searchbox").clear();
  await leagueSelect.getByRole("button", { name: "All", exact: true }).click();
  assert.equal(await cards.count(), total);
  assert(
    await leagueSelect
      .locator("img")
      .evaluateAll(
        (images) =>
          images.length === 10 && images.every((img) => img.naturalWidth > 0),
      ),
  );
  for (const width of [375, 1280]) {
    await page.setViewportSize({ width, height: 820 });
    if (width === 375) {
      await leagueSelect.getByText("Ligue 1").click();
      assert(await leagueSelect.evaluate((el) => el.scrollLeft > 0));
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
  await page.route("https://www.youtube-nocookie.com/**", (route) =>
    route.abort(),
  );
  await page.goto("http://127.0.0.1:5173/#match/zm9kftTvCOQ");
  await page.reload();
  await page.getByRole("button", { name: "Retry" }).waitFor({ timeout: 18000 });
  assert.match(
    await page.getByLabel("Match address").inputValue(),
    /zm9kftTvCOQ$/,
  );
  await page.unroute("https://www.youtube-nocookie.com/**");
  await page.getByRole("button", { name: "Retry" }).click();
  await page
    .locator(".feedback")
    .waitFor({ state: "detached", timeout: 18000 });
  await page.getByLabel("Close player").click();
  const { default: videos } = await import("./src/catalogue.json", {
    with: { type: "json" },
  });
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
