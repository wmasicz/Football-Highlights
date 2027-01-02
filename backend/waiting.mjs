import { planRetries } from "./retry.mjs";
import { readFileSync, writeFileSync } from "node:fs";
export function waitingFixtures(games, catalogue, now = Date.now()) {
  const available = new Set(catalogue.map((x) => x.fixtureId));
  const titles = new Set(
    catalogue.map((x) => [x.league, x.date, x.title].join("|")),
  );
  return games
    .filter(
      (g) =>
        g.finished !== 0 &&
        !available.has(g.id) &&
        Date.parse(g.date) >= now - 48 * 3600000 &&
        Date.parse(g.date) <= now &&
        !titles.has([g.league, g.date, g.home + " vs " + g.away].join("|")),
    )
    .map((g) => ({
      fixtureId: g.id,
      league: g.league,
      title: g.home + " vs " + g.away,
      date: g.date,
    }))
    .sort(
      (a, b) =>
        b.date.localeCompare(a.date) || a.fixtureId.localeCompare(b.fixtureId),
    );
}
export function saveWaiting(games, catalogue) {
  const backlog = JSON.parse(readFileSync("src/awaiting.json", "utf8"));
  saveBacklog(
    planRetries(games, backlog, catalogue, Date.now()).pending,
    catalogue,
  );
}

export function saveBacklog(pending, catalogue) {
  const prior = new Map(
    JSON.parse(readFileSync("src/awaiting.json", "utf8")).map((m) => [
      m.fixtureId,
      m.since,
    ]),
  );
  const now = new Date();
  const available = new Set(catalogue.map((r) => r.fixtureId));
  const rows = pending
    .filter((g) => !available.has(g.id))
    .map((g) => ({
      fixtureId: g.id,
      league: g.league,
      title: g.home + " vs " + g.away,
      date: g.date,
      since:
        prior.get(g.id) ??
        (Date.parse(g.date) >= now - 48 * 3600000
          ? now.toISOString()
          : undefined),
      season: g.season,
      round: g.round,
      homeId: g.homeId ?? undefined,
      awayId: g.awayId ?? undefined,
    }))
    .sort(
      (a, b) =>
        b.date.localeCompare(a.date) || a.fixtureId.localeCompare(b.fixtureId),
    );
  writeFileSync("src/awaiting.json", JSON.stringify(rows, null, 2) + "\n");
}
