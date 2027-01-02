import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: process.platform === "linux" ? "chrome" : "msedge",
});
try {
  const context = await browser.newContext({
    viewport: { width: 1250, height: 840 },
  });
  const p = await context.newPage();
  const base = "http://127.0.0.1:5173/beta/";
  const date = new Date().toISOString().slice(0, 10);
  const since = new Date().toISOString();
  const waiting = {
    league: "Serie A",
    fixtureId: "001",
    date,
    title: "Fiorentina vs Lazio",
    since,
  };
  const ready = {
    league: "Serie A",
    fixtureId: "002",
    date,
    title: "Cagliari vs Genoa",
    id: "abcdefghijk",
    embed: "about:blank",
  };
  const initial = {
    version: "one",
    pending: [waiting],
    matches: [
      ready,
      ...Array.from({ length: 28 }, (_, i) => ({
        ...ready,
        id: "test" + i,
        fixtureId: "a" + i,
        title: "Roma vs " + i,
      })),
    ],
  };
  let data = initial,
    fail = false,
    downloads = 0;
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  await context.route("**/*", async (route) => {
    const url = route.request().url();
    if (!url.startsWith(base)) return route.abort();
    const file = url.slice(base.length).split("?")[0];
    if (file === "data/version.json") {
      await gate;
      return route.fulfill({
        json: { version: data.version, count: data.matches.length },
      });
    }
    if (file === "data/matches.json") {
      downloads++;
      return fail
        ? route.fulfill({ status: 503 })
        : route.fulfill({ json: data });
    }
    return route.fulfill({ path: "dist/" + (file || "index.html") });
  });
  await p.goto(base, { waitUntil: "domcontentloaded" });
  const brand = p.getByRole("heading", { name: "Football Highlights" });
  await brand.waitFor();
  assert.equal(await brand.locator(".brand-text path").count(), 23);
  assert.equal(await p.locator(".card").count(), 0);
  assert.doesNotMatch(await p.locator("body").innerText(), /loading highlights/i);
  assert.equal(await brand.locator(".brand-mark path").evaluate(el => getComputedStyle(el).fill), "rgb(187, 245, 76)");
  release();
  await p.locator(".waiting").waitFor();
  await p.getByLabel("Available only").check();
  assert.equal(await p.locator(".waiting").count(), 0);
  await p.getByLabel("Available only").uncheck();
  await p.getByLabel("Hide spoilers").check();
  assert.equal(await p.locator(".thumbnail").count(), 0);
  await p.emulateMedia({ reducedMotion: "reduce" });
  await p.reload();
  assert.equal(await brand.locator(".brand-text path").last().evaluate(el => getComputedStyle(el).strokeDasharray), "none");
  await p.locator(".waiting").waitFor();
  assert(await p.getByLabel("Hide spoilers").isChecked());
  await p.getByLabel("Hide spoilers").uncheck();
  await p.locator('#competitions [aria-label="Serie A"]').click();
  const same = await p.locator(".waiting").elementHandle();
  await p.getByRole("button", { name: "Play Cagliari vs Genoa" }).click();
  const frame = await p.locator("dialog iframe").elementHandle();
  const refresh = () =>
    p.evaluate(() => window.dispatchEvent(new Event("online")));
  const before = downloads;
  await refresh();
  await p.waitForTimeout(250);
  assert.equal(downloads, before);
  data = {
    version: "two",
    pending: [],
    matches: [{ ...waiting, id: "12345678901" }, ...initial.matches],
  };
  fail = true;
  await refresh();
  await p.locator(".offline-note").waitFor();
  assert(await same.isDisabled());
  fail = false;
  await refresh();
  await p.locator(".waiting").waitFor({ state: "detached" });
  assert(await same.evaluate((el) => el.isConnected && !el.disabled));
  assert(
    await frame.evaluate(
      (el) => el === document.querySelector("dialog iframe"),
    ),
  );
  assert.equal(
    await p
      .locator('#competitions [aria-label="Serie A"]')
      .getAttribute("aria-pressed"),
    "true",
  );
  await p.getByLabel("Close player").click();
  await p.evaluate(() => scrollTo(0, 1200));
  await p.waitForTimeout(300);
  const anchor = await p.locator(".card").nth(12).elementHandle();
  const y = (await anchor.boundingBox()).y;
  data = {
    ...data,
    version: "three",
    matches: [
      ...data.matches,
      ...[1, 2, 3].map((i) => ({
        ...ready,
        fixtureId: "000" + i,
        id: "new" + i,
        title: "New vs " + i,
      })),
    ],
  };
  await refresh();
  await p.locator(".card").filter({ hasText: "New vs 1" }).waitFor();
  assert(Math.abs((await anchor.boundingBox()).y - y) < 2);
  await p.getByLabel("Available only").check();
  await p.getByLabel("Hide spoilers").check();
  await p.close();
  const again = await context.newPage();
  data = initial;
  await again.goto(base);
  assert(await again.getByLabel("Available only").isChecked());
  assert(await again.getByLabel("Hide spoilers").isChecked());
  assert.equal(await again.locator(".waiting, .thumbnail").count(), 0);
  await again.getByLabel("Available only").uncheck();
  await again.getByLabel("Hide spoilers").uncheck();
  await again.close();
  const last = await context.newPage();
  data = {
    version: "test",
    pending: [],
    matches: [{ ...ready, embed: undefined, alternatives: ["12345678901"] }],
  };
  await last.goto(base);
  await last.locator(".thumbnail").first().waitFor({ state: "attached" });
  assert(!(await last.getByLabel("Available only").isChecked()));
  assert(!(await last.getByLabel("Hide spoilers").isChecked()));
  await last.evaluate(() => {
    window.attempts = [];
    window.startup = [];
    window.YT = {
      Player: class {
        constructor(frame, { events }) {
          window.attempts.push(frame.src.split("?")[0]);
          const target = {
            unMute: () => window.startup.push("sound"),
            playVideo: () => window.startup.push("play"),
            unloadModule: (name) => window.startup.push(name),
          };
          events.onReady({ target });
          queueMicrotask(() =>
            window.attempts.length < 3
              ? events.onError({ data: 150 })
              : [1, 2, 1].forEach(data => events.onStateChange({ data, target })),
          );
        }
        destroy() {}
      },
    };
  });
  await last.locator(".card").click();
  await last.waitForFunction(() => window.attempts.length === 3);
  await last.waitForFunction(() => window.startup.includes("captions"));
  assert.deepEqual(
    await last.evaluate(() => window.startup),
    ["sound", "play", "sound", "play", "sound", "play", "captions"],
  );
  assert.deepEqual(await last.evaluate(() => window.attempts), [
    "https://www.youtube.com/embed/abcdefghijk",
    "https://www.youtube-nocookie.com/embed/abcdefghijk",
    "https://www.youtube.com/embed/12345678901",
  ]);
  assert.equal(context.pages().length, 1);
  console.log("Passed preferences on return and embedded player fallback");
  console.log(
    "Passed live replacement, preference persistence, unchanged manifest, failed fetch, player, filter and scroll checks",
  );
} finally {
  await browser.close();
}
