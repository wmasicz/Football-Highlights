import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: process.platform === "linux" ? "chrome" : "msedge",
});
try {
  const base = "https://wmasicz.github.io/Football-Highlights/beta/";
  const p = await browser.newPage({
    viewport: { width: 360, height: 800 },
    isMobile: true,
    hasTouch: true,
  });
  p.setDefaultTimeout(5000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  const now = new Date().toISOString(),
    date = now.slice(0, 10);
  const waiting = {
    fixtureId: "2",
    league: "Champions League",
    title: "Arsenal vs Chelsea",
    date,
    since: now,
  };
  let data = {
    version: "one",
    matches: [
      {
        id: "abcdefghijk",
        fixtureId: "1",
        league: "Premier League",
        title: "Arsenal vs Brighton",
        date,
      },
      {
        id: "01234567891",
        fixtureId: "3",
        league: "Premier League",
        title: "Chelsea vs Newcastle",
        date,
      },
    ],
    pending: [waiting],
  };
  await p.route("**/*", (r) => {
    const url = r.request().url();
    if (!url.startsWith(base)) return r.abort();
    const file = url.slice(base.length).split("?")[0];
    if (file === "data/version.json")
      return r.fulfill({
        json: { version: data.version, count: data.matches.length },
      });
    if (file === "data/matches.json") return r.fulfill({ json: data });
    return r.fulfill({ path: "dist/" + (file || "index.html") });
  });
  await p.goto(base);
  const tap = (name) => p.getByRole("button", { name, exact: true }).tap();
  const mine = () => p.locator(".views button").last().tap();
  const refresh = () =>
    p.evaluate(() => window.dispatchEvent(new Event("refresh-matches")));
  await mine();
  await tap("+ Add teams");
  await p.getByLabel("Find a team").fill("ars");
  await tap("Follow Arsenal");
  await tap("Done");
  assert.equal(await p.locator(".card").count(), 2);
  await tap("Latest");
  await p.getByLabel("Search teams").fill("chel");
  await tap("Follow Chelsea");
  assert.equal(await p.getByLabel("Search teams").inputValue(), "chel");
  await p.locator(".competition-toggle").tap();
  await tap("Champions League");
  assert.equal(await p.locator(".card").count(), 1);
  await mine();
  assert.equal(await p.locator(".card").count(), 3);
  assert.equal(await p.locator(".count").count(), 0);
  await p.getByLabel("Available only").check();
  await p.getByLabel("Hide spoilers").check();
  assert.equal(await p.locator(".card").count(), 2);
  assert.equal(await p.locator(".thumbnail").count(), 0);
  await tap("Arsenal");
  assert.equal(await p.locator(".card").count(), 1);
  await tap("Latest");
  assert.equal(await p.getByLabel("Search teams").inputValue(), "chel");
  assert.equal(await p.locator(".competition-toggle").innerText(), "Champions League");
  assert.equal(await p.locator(".card").count(), 0);
  await p.getByText(/Highlights are pending/).waitFor();
  await p.reload();
  await mine();
  assert.equal(await p.locator(".club-strip button").count(), 3);
  data = {
    version: "two",
    pending: [],
    matches: [
      ...data.matches,
      { ...waiting, id: "11111111111", addedAt: now, date: "2025-01-01" },
    ],
  };
  await refresh();
  assert.equal(await p.locator(".count").innerText(), "1");
  assert.equal(await p.locator(".dot").count(), 2);
  assert.match(
    await p.locator(".card").first().innerText(),
    /Arsenal vs Chelsea/,
  );
  assert.equal(await p.locator(".new-tag").count(), 1);
  await p.evaluate(() => {
    window.YT = {
      Player: class {
        constructor(el, { events }) {
          window.startClip = () =>
            events.onStateChange({ data: 1, target: {} });
        }
        destroy() {}
      },
    };
  });
  await tap("Play Arsenal vs Chelsea");
  assert.equal(await p.locator(".count").count(), 1);
  await p.waitForFunction(() => window.startClip !== undefined);
  await p.evaluate(() => window.startClip());
  await tap("Close player");
  assert.equal(await p.locator(".count").count(), 0);
  data = {
    ...data,
    version: "three",
    matches: [
      ...data.matches,
      { ...waiting, id: "22222222222", fixtureId: "4", addedAt: now },
    ],
  };
  await refresh();
  await tap("Mark all as seen");
  await p.reload();
  await mine();
  assert.equal(await p.locator(".count").count(), 0);
  await tap("Manage teams");
  await tap("Unfollow Arsenal");
  await tap("Unfollow Chelsea");
  await tap("Done");
  await p.getByText("Follow your teams").waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "Passed favourites, filters, refresh, counters, playback and persistence",
  );
} finally {
  await browser.close();
}
