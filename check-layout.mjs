import { chromium } from "playwright-core";
import assert from "node:assert/strict";
if (process.argv.includes("--ci-only") && !process.env.GITHUB_ACTIONS)
  process.exit(0);
const browser = await chromium.launch({
  channel: process.platform === "linux" ? "chrome" : "msedge",
});
const live = process.argv.includes("--live");
try {
  const page = await browser.newPage();
  const base = live
    ? "https://wmasicz.github.io/Football-Highlights/beta/"
    : "http://127.0.0.1:5173/";
  if (!live) {
    await page.route("**/*", (route) => {
      const url = route.request().url();
      if (!url.startsWith(base)) return route.abort();
      return route.fulfill({
        path: "dist/" + (url.slice(base.length).split("?")[0] || "index.html"),
      });
    });
  }
  await page.goto(base + (live ? "?layout=" + Date.now() : ""), {
    waitUntil: "domcontentloaded",
  });
  await page.locator(".card").first().waitFor();
  for (const [width, height] of [
    [1512, 900],
    [390, 844],
    [360, 800],
    [320, 680],
  ]) {
    await page.setViewportSize({ width, height });
    const [left, right] = await page.locator(".preferences label").evaluateAll(
      labels => labels.map(label => label.getBoundingClientRect().toJSON()),
    );
    assert.equal(left.y, right.y);
    assert.ok(left.height >= 44 && right.height >= 44 && right.right <= width);
    if (width <= 600) assert.ok(Math.abs(left.width - right.width) < 1);
    for (const league of ["Ekstraklasa", "Ligue 1"]) {
      const toggle = page.locator(".competition-toggle");
      if (await toggle.isVisible()) await toggle.click();
      await page
        .locator("#competitions")
        .getByRole("button", { name: league, exact: true })
        .click();
      await page
        .locator(".card small")
        .first()
        .getByText(league, { exact: true })
        .waitFor();
      if (width <= 600) {
        const fits = await page.locator(".team-search input").evaluate(input => {
          const ctx = document.createElement("canvas").getContext("2d");
          ctx.font = getComputedStyle(input, "::placeholder").font;
          return document.documentElement.scrollWidth <= innerWidth &&
            ctx.measureText(input.placeholder).width <= input.clientWidth;
        });
        assert.ok(fits, `Search text or page overflows at ${width}px`);
      }
      const sizes = await page.locator(".card").evaluateAll((cards) =>
        cards.map((card) => {
          const cover = card.querySelector(".cover");
          const img = cover.querySelector(".thumbnail, .match-art");
          const box = cover.getBoundingClientRect();
          return [
            box.width,
            box.height,
            card.clientWidth,
            img.offsetParent === cover,
            Math.abs(img.getBoundingClientRect().width - box.width) < 1,
          ];
        }),
      );
      assert.ok(sizes.length > 0);
      for (const [w, h, card, contained, fits] of sizes)
        assert.ok(
          w > 0 &&
            Math.abs(w - card) < 1 &&
            Math.abs(h - (w * 9) / 16) < 1 &&
            contained &&
            fits,
          league + " " + JSON.stringify(sizes[0]),
        );
      if (live)
        await page
          .locator(".cover .thumbnail")
          .first()
          .evaluate((img) => img.decode());
      console.log(width, league, sizes.length, sizes[0]);
    }
  }
} finally {
  await browser.close();
}
