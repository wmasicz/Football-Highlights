import { test } from "node:test";
import assert from "node:assert/strict";
import { stampAdditions } from "./backend/added.mjs";
import { visibleGames } from "./src/live.js";
import { isNew, toggleTeam, markSeen } from "./src/favourites.js";

const game = {
  fixtureId: "1",
  id: "clip",
  title: "Arsenal vs Chelsea",
  date: "2026-10-10",
};
test("Late upload ranks above newer match and keeps first publication on replacement", () => {
  const previous = [{ ...game, id: "old", fixtureId: "2", date: "2026-10-11" }];
  const matches = stampAdditions(
    previous,
    [...previous, { ...game }],
    "2026-10-12T10:00:00Z",
  );
  assert.equal(matches[0].addedAt, undefined);
  assert.equal(
    visibleGames({ matches, pending: [] }, "", Date.now())[0].id,
    "clip",
  );
  assert.equal(
    stampAdditions(matches, [{ ...game, id: "backup" }])[0].addedAt,
    matches[1].addedAt,
  );
});
test("Following both teams skips archive and pending, counts one upload and clears both on playback", () => {
  const pending = { ...game, pending: true },
    old = { ...game, fixtureId: "2" };
  let saved = toggleTeam({}, "Arsenal", [old, pending]);
  saved = toggleTeam(saved, "Chelsea", [old, pending]);
  assert.equal(isNew(saved, old), false);
  assert.equal(isNew(saved, pending), false);
  assert.equal(isNew(saved, game), true);
  assert.equal(isNew(markSeen(saved, [game]), game), false);
  assert.equal(isNew(toggleTeam(saved, "Chelsea", []), game), true);
  assert.equal(
    isNew(saved, { ...game, title: "Arsenal Women vs Barcelona" }),
    false,
  );
});
