import { chromium } from "playwright-core";
import assert from "node:assert/strict";

const browser = await chromium.launch({
  channel: process.platform === "linux" ? "chrome" : "msedge",
});
const base = "https://wmasicz.github.io/Football-Highlights/beta/";
try {
  for (const scale of [1, 1.6, 2]) {
    const page = await browser.newPage({
      viewport: { width: 512, height: 390 },
      isMobile: true,
      hasTouch: true,
      deviceScaleFactor: scale,
    });
    if (!process.argv.includes("--live"))
      await page.route(base + "**", route => {
        const path = new URL(route.request().url()).pathname.slice(new URL(base).pathname.length);
        return route.fulfill({ path: "dist/" + (path || "index.html") });
      });
    await page.goto(base + "?verify=" + Date.now(), { waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: "Play Cagliari vs Genoa", exact: true }).first().tap();
    const screen = page.locator(".screen");
    const player = page.frameLocator(".screen iframe");
    const video = player.locator("video").first();
    await video.waitFor({ state: "attached" });
    await page.locator("dialog .feedback").waitFor({ state: "hidden", timeout: 90000 });
    for (const [width, height] of [[512,390], [390,844], [800,390]]) {
      await page.setViewportSize({width, height});
      await page.waitForTimeout(1000);
      const box = await screen.boundingBox();
      const movie = await video.boundingBox();
      console.log(scale, width, box.width, movie.width, movie.height);
      assert.ok(box.width > 200 && box.y + box.height <= height);
      for (const key of ["x", "y", "width", "height"])
        assert.ok(Math.abs(box[key] - movie[key]) < 3, key);
      if (process.argv.includes("--screenshots"))
        await page.screenshot({path: ".local/player-" + scale + "-" + width + ".png"});
    }
    await page.close();
  }
} finally {
  await browser.close();
}
