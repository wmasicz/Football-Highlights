import { chromium } from "playwright-core";
import { leagueName } from "../src/leagues.js";
export async function verifyClips(candidates, onResult) {
  const b = await chromium.launch({ channel: "msedge" });
  const good = [];
  async function verify([league, title, id, date]) {
    if (!leagueName(league) || !/^[\w-]{11}$/.test(id)) return;
    const p = await b.newPage();
    const timer = setTimeout(() => p.close().catch(() => {}), 22000);
    try {
      await p.route("http://127.0.0.1:5173/check", (r) =>
        r.fulfill({
          contentType: "text/html",
          body:
            '<iframe width="720" height="420" src="https://www.youtube-nocookie.com/embed/' +
            id +
            '?hl=en"></iframe>',
        }),
      );
      await p.goto("http://127.0.0.1:5173/check", {
        waitUntil: "domcontentloaded",
        timeout: 12000,
      });
      const frame = p.frameLocator("iframe");
      await frame
        .locator("video")
        .first()
        .waitFor({ state: "attached", timeout: 8000 });
      await p.waitForTimeout(2000);
      if (
        await frame
          .locator("video")
          .first()
          .evaluate((v) => v.paused)
      )
        await p.mouse.click(360, 210);
      const f = p.frames()[1];
      await f.waitForFunction(
        () => {
          const v = document.querySelector("video");
          return (
            v &&
            !v.error &&
            !v.paused &&
            v.currentTime > 1 &&
            v.getVideoPlaybackQuality().totalVideoFrames > 10 &&
            !document.querySelector(".ad-showing")
          );
        },
        null,
        { timeout: 8500 },
      );
      console.log("Playing", title, id);
      good.push({ league, title, id, date });
      onResult(id, true);
    } catch {
      console.log("Unconfirmed", title);
      onResult(id, false);
    } finally {
      clearTimeout(timer);
      await p.close();
    }
  }
  try {
    for (let i = 0; i < candidates.length; i += 2)
      await Promise.all(candidates.slice(i, i + 2).map(verify));
  } finally {
    await b.close();
  }
  return good;
}
