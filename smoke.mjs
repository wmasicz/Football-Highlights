import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "msedge" });
try {
  const p = await browser.newPage();
  p.setDefaultTimeout(16000);
  await p.goto("http://127.0.0.1:5173/");
  const cards = p.locator(".grid a");
  await cards.first().waitFor();
  console.log("recent", await cards.count());
  for (const width of [1280, 375]) {
    await p.setViewportSize({ width, height: 800 });
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    assert.match(
      await cards.first().getAttribute("href"),
      /^https:\/\/www.youtube.com\/watch/,
    );
  }
  const popup = p.waitForEvent("popup");
  await cards.first().click();
  const yt = await popup;
  await yt.waitForLoadState("domcontentloaded");
  console.log(yt.url().split("?")[0], await yt.title());
  await yt.close();
  await p.getByRole("searchbox").fill("zzzzxyz");
  await p.getByText(/Brak wyników/).waitFor();
  await p.getByRole("searchbox").clear();
  await p.getByText("Archiwum 2026").click();
  await p.getByText(/Archiwalne nagrania/).waitFor();
  console.log("archive", await cards.count());
  await cards.first().click();
  await p.locator("dialog iframe").waitFor();
  await p.keyboard.press("Escape");
  await p.locator("dialog").waitFor({ state: "detached" });
} finally {
  await browser.close();
}
