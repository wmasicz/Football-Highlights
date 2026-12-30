import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "msedge" });
try {
  const page = await browser.newPage();
  await page.goto("http://127.0.0.1:5173/");
  const cards = page.locator(".card");
  await cards.first().waitFor();
  const total = await cards.count();
  assert.equal(await page.locator("select,input").count(), 2);
  assert.equal(await page.locator("html").getAttribute("lang"), "en");
  await page.getByLabel("League", { exact: true }).selectOption({ index: 1 });
  assert((await cards.count()) > 0);
  await page.getByRole("searchbox").fill("zzzzz");
  assert.equal(await cards.count(), 0);
  await page.getByRole("searchbox").clear();
  await page.getByLabel("League", { exact: true }).selectOption("");
  assert.equal(await cards.count(), total);
  for (const width of [375, 1280]) {
    await page.setViewportSize({ width, height: 820 });
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  }
  await cards.first().click();
  const player = page.frameLocator("dialog iframe");
  await player
    .locator("video")
    .first()
    .waitFor({ state: "attached", timeout: 12000 });
  await page.waitForTimeout(3000);
  if (
    await player
      .locator("video")
      .first()
      .evaluate((v) => v.paused)
  )
    await page.locator("iframe").click();
  await page.frames()[1].waitForFunction(
    () => {
      const v = document.querySelector("video");
      return (
        v &&
        !v.paused &&
        v.currentTime > 1 &&
        !document.querySelector(".ad-showing")
      );
    },
    null,
    { timeout: 15000 },
  );
  assert.equal(page.context().pages().length, 1);
  await page.getByLabel("Close player").click();
  await page.locator("iframe").waitFor({ state: "detached" });
  console.log(
    "Passed: filters, layout, embedded playback and close.",
    total,
    "matches",
  );
} finally {
  await browser.close();
}
