import test from "node:test";
import assert from "node:assert/strict";
import { day, recent } from "./src/feed.js";
test("local calendar crosses year", () =>
  assert.equal(day(1, new Date(2026, 0, 1)), "2025-12-31"));
test("only YouTube IDs enter player", () => {
  assert.equal(
    recent({ strVideo: "https://evil.example/watch?v=abcdefghijk" }),
    undefined,
  );
  assert.equal(
    recent({ strVideo: "https://youtu.be/abcdefghijk" }).videos[0].src,
    "https://www.youtube-nocookie.com/embed/abcdefghijk",
  );
});
