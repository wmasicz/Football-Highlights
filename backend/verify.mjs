import { matchesFixture } from "./team-names.mjs";
import { isHighlight } from "./match.mjs";
import { chromium } from "playwright-core";
import { leagueName } from "../src/leagues.js";
import {
  needsPages,
  pagesOrigin,
  standardHost,
  privateHost,
} from "../src/playback.js";
import reviewed from "./reviewed.json" with { type: "json" };

// A reviewed club upload can omit its own club name or the word highlights.
// Never transfer a review to another fixture or skip the playback check.
export function reviewedLabel(id, date, title, metadata) {
  const review = reviewed[id];
  if (
    review?.fixture !== date + " " + title ||
    metadata.duration < 60 ||
    metadata.duration > 1200
  )
    return metadata.title;
  return metadata.title + " " + review.club + " Highlights";
}
export function descriptionConfirms(fixture, intro) {
  return (
    /^(?:watch (?:the )?)?(?:extended )?highlights (?:as|from|of) /i.test(
      intro,
    ) && matchesFixture(fixture, intro)
  );
}
export async function verifyClips(candidates, onResult) {
  const b = await chromium.launch({
    channel: process.platform === "linux" ? "chrome" : "msedge",
  });
  const good = [];
  async function verify([league, title, id, date], domain = standardHost) {
    if (!leagueName(league) || !/^[\w-]{11}$/.test(id)) return;
    const p = await b.newPage();
    const pages = needsPages(id) || process.env.ROLLING_SYNC === "1";
    const timer = setTimeout(
      () => p.close().catch(() => {}),
      needsPages(id) ? 200000 : 30000,
    );
    try {
      const url = pages
        ? pagesOrigin + "/Football-Highlights/"
        : "http://127.0.0.1:5173/check";
      if (!pages)
        await p.route(url, (route) =>
          route.fulfill({ contentType: "text/html", body: "<body></body>" }),
        );
      const response = await p.goto(url, {
        waitUntil: "domcontentloaded",
        timeout: 12000,
      });
      if (!response?.ok() || new URL(p.url()).origin !== new URL(url).origin)
        throw Error("Verification page unavailable");
      await p.evaluate(() =>
        document.body.replaceChildren(document.createElement("div")),
      );
      await p.addScriptTag({ url: "https://www.youtube.com/iframe_api" });
      await p.waitForFunction(() => window.YT?.Player, null, { timeout: 8000 });
      await p.evaluate(
        ([videoId, host]) => {
          new YT.Player(document.body.firstElementChild, {
            videoId,
            width: 720,
            height: 420,
            host,
            playerVars: { hl: "en", origin: location.origin, playsinline: 1 },
            events: { onError: (e) => (window.playerError = e.data) },
          });
        },
        [id, domain],
      );
      const frame = p.frameLocator("iframe");
      await frame
        .locator("video, .ytp-error-content-wrap")
        .first()
        .waitFor({ state: "attached", timeout: 8000 });
      if (await frame.locator(".ytp-error-content-wrap").first().isVisible())
        throw Error("Playback blocked");
      await frame
        .locator("video")
        .first()
        .waitFor({ state: "attached", timeout: 8000 });
      await p.waitForTimeout(700);
      if (
        await frame
          .locator("video")
          .first()
          .evaluate((v) => v.paused)
      )
        await p.mouse.click(360, 210);
      const f = p
        .frames()
        .find((frame) => frame.url().startsWith(domain + "/embed/"));
      await f.waitForFunction(
        () => {
          if (document.body.innerText.includes("This video is unavailable"))
            throw Error("Unavailable");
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
        { timeout: needsPages(id) ? 175000 : 14000 },
      );
      const metadata = await f.evaluate(() => ({
        title: document.title,
        duration: document.querySelector("video").duration,
      }));
      const fixtureLabel = reviewedLabel(id, date, title, metadata);
      let label = fixtureLabel;
      if (
        !isHighlight(label, metadata.duration) &&
        matchesFixture(title, label)
      ) {
        const response = await fetch("https://www.youtube.com/watch?v=" + id, {
          signal: AbortSignal.timeout(6000),
        });
        if (response.ok) {
          const intro =
            (await response.text()).match(
              /"shortDescription":"([^"\\]{1,220})/,
            )?.[1] ?? "";
          if (descriptionConfirms(title, intro)) label += " Highlights";
        }
      }
      if (
        !isHighlight(label, metadata.duration) ||
        !matchesFixture(title, fixtureLabel)
      ) {
        console.log("Not confirmed as highlights", metadata.title);
        onResult(id, false, "metadata");
        return;
      }
      console.log(
        "Playing",
        title,
        id,
        Math.round(metadata.duration),
        metadata.title,
      );
      good.push({ league, title, id, date });
      onResult(id, true);
    } catch (error) {
      const code = await p
        .evaluate(() => window.playerError)
        .catch(() => undefined);
      const reason = code
        ? "youtube-" + code
        : error.name === "TimeoutError" || p.isClosed()
          ? "timeout"
          : error.message.split("\n")[0];
      if (domain === standardHost) {
        clearTimeout(timer);
        await p.close();
        return verify([league, title, id, date], privateHost);
      }
      console.log("Unconfirmed", title, id, reason);
      onResult(id, false, reason);
    } finally {
      clearTimeout(timer);
      if (!p.isClosed()) await p.close();
    }
  }
  try {
    const queue = candidates.values();
    async function worker() {
      for (const candidate of queue) await verify(candidate);
    }
    await Promise.all(
      Array.from({ length: Math.min(2, candidates.length) }, worker),
    );
  } finally {
    await b.close();
  }
  return good;
}
