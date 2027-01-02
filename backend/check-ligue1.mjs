import { chromium } from "playwright-core";
import catalogue from "../src/catalogue.json" with { type: "json" };

// Official Ligue 1 channel and beIN SPORTS USA, season 2026/27.
const candidates = [
  ["2489561", "Angers vs Lens", "RjrTWLNDR9w", "xc0u8w6"],
  ["2489521", "Troyes vs Lens", "2g6AofoSXvo", "xbp5urm"],
  ["2489498", "Angers vs Troyes", "NOQZlWdA0eY", "xbacvse"],
  ["2489477", "Auxerre vs Angers", "VDGJi5jyfhs", "xb288ky"],
  ["2489469", "Lens vs Auxerre", "T5ry1yfDnJQ", "xazu2e6"],
];

async function probe(browser, url) {
  const page = await browser.newPage();
  try {
    const local = "http://127.0.0.1:5173/check";
    await page.route(local, (route) =>
      route.fulfill({
        contentType: "text/html",
        body: '<iframe width="720" height="405" allow="autoplay"></iframe>',
      }),
    );
    await page.goto(local);
    const frame = page.frames()[1];
    const navigation = frame.waitForNavigation({
      waitUntil: "domcontentloaded",
      timeout: 15000,
    });
    await page.locator("iframe").evaluate((el, src) => (el.src = src), url);
    const response = await navigation;
    if (!response.ok()) return "HTTP " + response.status();
    const result = await frame.waitForFunction(
      async () => {
        const error = document.querySelector(
          ".ytp-error-content-wrap",
        )?.innerText;
        if (error) return error.replace(/\s+/g, " ").slice(0, 180);
        const video = Array.from(document.querySelectorAll("video")).find(
          (item) => item.duration > 90,
        );
        if (!video || document.querySelector(".ad-showing")) return false;
        video.muted = true;
        if (video.paused) await video.play().catch(() => {});
        return !video.paused && video.currentTime > 2 && video.duration > 90;
      },
      null,
      { timeout: 45000 },
    );
    const status = await result.jsonValue();
    return status === true
      ? "Playback detected, review content before publishing"
      : status;
  } catch (error) {
    return error.message.split("\n")[0];
  } finally {
    await page.close();
  }
}

const browser = await chromium.launch({ channel: "msedge" });
try {
  for (const [fixture, title, youtube, dm] of candidates) {
    const current = catalogue.find((row) => row.fixtureId === fixture);
    if (current?.id.startsWith("ligue1-")) {
      const status = await probe(browser, current.embed);
      console.log(title, current.embed, status);
      if (!status.startsWith("Playback detected")) process.exitCode = 1;
      continue;
    }
    if (current) continue;
    await Promise.all(
      [
        "https://www.youtube-nocookie.com/embed/" +
          youtube +
          "?autoplay=1&mute=1",
        "https://geo.dailymotion.com/player.html?video=" + dm,
      ].map(async (url) => console.log(title, url, await probe(browser, url))),
    );
  }
} finally {
  await browser.close();
}
