import { chromium } from "playwright-core";
import { readFile, writeFile } from "node:fs/promises";
import { day, recent } from "./src/feed.js";
const candidates = JSON.parse(
  await readFile("candidates.json", "utf8").then((s) =>
    s.replace(/^\uFEFF/, ""),
  ),
);
if (!process.argv.includes("--offline-list")) {
  for (let i = 1; i <= 5; i++) {
    try {
      const r = await fetch(
        "https://www.thesportsdb.com/api/v1/json/123/eventshighlights.php?s=Soccer&d=" +
          day(i),
        { signal: AbortSignal.timeout(9000) },
      );
      if (!r.ok) throw Error(r.status);
      for (const row of (await r.json()).tvhighlights ?? []) {
        const item = recent(row, day(i));
        if (item)
          candidates.unshift([
            item.league,
            item.title,
            new URL(item.videos[0].link).searchParams.get("v"),
            item.date,
          ]);
      }
    } catch (e) {
      console.warn("Feed unavailable", e.message);
      break;
    }
  }
}
const b = await chromium.launch({ channel: "msedge" });
const good = [];
async function verify([league, title, id, date]) {
  if (!/^[\w-]{11}$/.test(id)) return;
  const p = await b.newPage();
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
          !document.querySelector(".ad-showing")
        );
      },
      null,
      { timeout: 8500 },
    );
    console.log("Playing", title);
    good.push({ league, title, id, date });
  } catch {
    console.log("Unconfirmed", title);
  } finally {
    await p.close();
  }
}
try {
  for (let i = 0; i < candidates.length; i += 2)
    await Promise.all(candidates.slice(i, i + 2).map(verify));
} finally {
  await b.close();
}
if (!good.length)
  throw Error("No confirmed playback. Keeping previous catalogue.");
const old = JSON.parse(
  await readFile("src/catalogue.json", "utf8")
    .then((s) => s.replace(/^\uFEFF/, ""))
    .catch(() => "[]"),
);
const keep = old.filter((m) => !candidates.some((c) => c[2] === m.id));
const merged = [
  ...new Map([...good, ...keep].map((m) => [m.id, m])).values(),
].sort((a, b) => (b.date || "").localeCompare(a.date || ""));
await writeFile(
  "src/catalogue.json",
  JSON.stringify(merged.slice(0, 100), null, 2) + "\n",
);
