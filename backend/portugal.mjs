import { chromium } from "playwright-core";
import { readFileSync, writeFileSync } from "node:fs";
import { all } from "./store.mjs";
import { vsportsClip, vsportsCandidate } from "./vsports.mjs";

const path = "backend/vsports.json";
const verified = JSON.parse(readFileSync(path, "utf8"));
const games = all(
  "SELECT * FROM games WHERE league='Primeira Liga' AND season='2026-2027' AND finished=1 AND NOT EXISTS(SELECT 1 FROM clips WHERE game=games.id AND state='ok')",
).filter((g) => !verified[g.id]);
async function check(browser, url) {
  const page = await browser.newPage();
  try {
    await page.route("http://127.0.0.1:5173/check", (r) =>
      r.fulfill({
        contentType: "text/html",
        body: '<iframe width="720" height="420" src="' + url + '"></iframe>',
      }),
    );
    await page.goto("http://127.0.0.1:5173/check", {
      waitUntil: "domcontentloaded",
    });
    const frame = page.frameLocator("iframe");
    await frame
      .locator("video")
      .first()
      .waitFor({ state: "attached", timeout: 18000 });
    await page.waitForTimeout(2200);
    await page.locator("iframe").click();
    const result = await page.frames()[1].waitForFunction(
      () => {
        const v = document.querySelector("video");
        return (
          v &&
          !v.error &&
          !v.paused &&
          v.currentTime > 2 &&
          v.getVideoPlaybackQuality().totalVideoFrames > 20 &&
          v.duration
        );
      },
      null,
      { timeout: 15000 },
    );
    return await result.jsonValue();
  } finally {
    await page.close();
  }
}
const base = "https://vsports.pt/vsports/competicao/i-liga/31/";
async function get(url) {
  const r = await fetch(url, { signal: AbortSignal.timeout(18000) });
  if (!r.ok) throw Error("VSPORTS " + r.status);
  return r.text();
}
if (games.length) {
  const index = await get(base);
  const rounds = new Map(
    [
      ...index.matchAll(
        /href="(\/vsports\/competicao\/i-liga\/31\/jornadas\/\d+)">(\d+)ª Jornada/g,
      ),
    ].map(([, path, i]) => [i, path]),
  );
  const browser = await chromium.launch({ channel: "msedge" });
  try {
    for (const [round, fixtures] of Object.entries(
      Object.groupBy(games, (g) => g.round),
    )) {
      if (!rounds.has(round)) continue;
      const html = await get(new URL(rounds.get(round), base));
      const images = new Map(
        [
          ...html.matchAll(
            /https:\/\/vsports-images\.ams3\.cdn\.digitaloceanspaces\.com\/images\/thumbnails\/video\/vsports\/liga\/2627\/(\d+)_[\w.]+\.jpeg/g,
          ),
        ].map(([url, id]) => [id, url]),
      );
      for (const [url, id] of html.matchAll(
        /https:\/\/vsports\.pt\/vsports\/embd\/[a-z0-9-]+-resumo-[a-z0-9-]+-(\d+)\?autostart=false/g,
      )) {
        const image = images.get(id);
        const game = fixtures.find(
          (g) => !verified[g.id] && vsportsCandidate(g, url, image),
        );
        if (!game) continue;
        try {
          const seconds = await check(browser, url);
          const clip = vsportsClip(game, url, image, seconds);
          if (!clip) continue;
          verified[game.id] = clip;
          writeFileSync(path, JSON.stringify(verified, null, 2) + "\n");
          console.log("Verified", game.home, game.away, seconds);
        } catch (e) {
          console.warn(game.id, e.message.slice(0, 55));
        }
      }
    }
  } finally {
    await browser.close();
  }
}
