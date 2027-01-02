import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const youtubeHost = (search) =>
  search === "?player=private"
    ? "https://www.youtube-nocookie.com"
    : "https://www.youtube.com";
const live = process.argv.includes("--live");
const base = "https://wmasicz.github.io/Football-Highlights/beta/";
const b = await chromium.launch({
  channel: process.platform === "linux" ? "chrome" : "msedge",
});
async function probe(id, search) {
  const context = await b.newContext();
  try {
    const p = await context.newPage();
    if (!live)
      await p.route(base + "**", (r) => {
        const name = new URL(r.request().url()).pathname.slice(
          new URL(base).pathname.length,
        );
        return r.fulfill({ path: "dist/" + (name || "index.html") });
      });
    await p.goto(base + search + "#match/" + id, {
      waitUntil: "domcontentloaded",
      timeout: 20000,
    });
    const locator = p.locator("dialog iframe");
    await locator.waitFor({ timeout: 15000 });
    const src = await locator.getAttribute("src");
    assert.ok(src.startsWith(youtubeHost(search) + "/embed/" + id + "?"), src);
    const frame = await (await locator.elementHandle()).contentFrame();
    frame
      .waitForSelector(".ad-showing", { state: "attached", timeout: 74000 })
      .then(() => console.log(id, search || "default", "ad indicator observed"))
      .catch(() => {});
    await frame.waitForFunction(
      () => {
        const v = document.querySelector("video");
        return (
          v &&
          !v.paused &&
          v.currentTime > 2 &&
          v.duration > 60 &&
          v.getVideoPlaybackQuality().totalVideoFrames > 15 &&
          !document.querySelector(".ad-showing")
        );
      },
      null,
      { timeout: 75000 },
    );
    assert.ok(
      (await locator.getAttribute("src")).startsWith(
        youtubeHost(search) + "/embed/" + id + "?",
      ),
    );
    assert.equal(context.pages().length, 1);
    await p.getByLabel("Close player").click();
    await locator.waitFor({ state: "detached" });
    assert.equal(new URL(p.url()).search, search);
    console.log(id, search || "default", "played");
  } catch (e) {
    console.log(id, search || "default", e.message.slice(0, 125));
    process.exitCode = 1;
  } finally {
    await context.close();
  }
}
try {
  const ids = process.argv
    .slice(2)
    .filter((arg) => /^[a-zA-Z0-9_-]{11}$/.test(arg));
  const cases = (
    ids.length ? ids : ["nbdGSHQ2aKI", "1kQdq-yx2Tc", "t0Xe3vcs_98"]
  ).values();
  async function run() {
    for (const id of cases)
      for (const mode of ["", "?player=private"]) await probe(id, mode);
  }
  await Promise.all([run(), run()]);
} finally {
  await b.close();
}
