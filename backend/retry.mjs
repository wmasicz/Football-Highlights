import { canonical, normalize } from "../src/search.js";

const day = 86400000;
const terms = {
  "La Liga": ["resumen", "skrót meczu", "resumo"],
  "Serie A": ["sintesi", "skrót meczu", "resumo"],
  "Ligue 1": ["résumé", "skrót meczu", "maç özeti"],
  Bundesliga: ["Zusammenfassung", "skrót meczu", "resumen"],
  Ekstraklasa: ["skrót meczu", "najlepsze akcje", "skrót"],
};
export function alternateQuery(game, slot) {
  const words = terms[game.league] ?? ["skrót meczu", "resumen", "resumo"];
  const short = (team) =>
    normalize(team)
      .replace("brighton and hove albion", "brighton")
      .replace("manchester united", "man utd")
      .replace("atletico madrid", "atletico de madrid")
      .replace("paris saint germain", "psg");
  const pair = [short(game.home), short(game.away)];
  if (slot % 2) pair.reverse();
  const date = (n) =>
    new Date(Date.parse(game.date) + n * day).toISOString().slice(0, 10);
  return (
    pair.join(" ") +
    " " +
    words[slot % words.length] +
    " after:" +
    date(-1) +
    " before:" +
    date(5)
  );
}

// Recent fixtures get a pass every run. Older gaps share a rotating budget.
export function planRetries(current, backlog, catalogue, now) {
  const covered = new Set(catalogue.map((row) => row.fixtureId));
  const titles = new Set(
    catalogue.map((row) =>
      [
        row.league,
        row.date,
        row.title.split(" vs ").map(canonical).join(" vs "),
      ].join("|"),
    ),
  );
  const games = new Map();
  for (const row of backlog) {
    const [home, away] = row.title.split(" vs ");
    if (!home || !away || !row.fixtureId) continue;
    const date = new Date(row.date);
    const year = date.getUTCFullYear() - Number(date.getUTCMonth() < 6);
    games.set(row.fixtureId, {
      id: row.fixtureId,
      league: row.league,
      home,
      away,
      date: row.date,
      season: row.season ?? year + "-" + (year + 1),
      round: row.round,
      homeId: row.homeId,
      awayId: row.awayId,
      finished: 1,
    });
  }
  for (const game of current)
    if (game.finished !== 0 && Date.parse(game.date) >= now - 14 * day)
      games.set(game.id, game);
  const pending = [...games.values()].filter(
    (g) =>
      !covered.has(g.id) &&
      !titles.has(
        [g.league, g.date, canonical(g.home) + " vs " + canonical(g.away)].join(
          "|",
        ),
      ) &&
      Date.parse(g.date) <= now,
  );
  const active = pending.filter((g) => Date.parse(g.date) >= now - 14 * day);
  const older = pending
    .filter((g) => Date.parse(g.date) < now - 14 * day)
    .sort((a, b) => a.id.localeCompare(b.id));
  const slot = Math.floor(now / (4 * 3600000));
  for (let i = 0; i < Math.min(5, older.length); i++)
    active.push(older[(slot * 5 + i) % older.length]);
  return { pending, active, slot };
}

// A failed player is a failure of one video, never of the entire fixture.
export async function resolveClips(games, candidates, verify, searchAgain) {
  const byGame = new Map(games.map((g) => [g.id, g]));
  const attempted = new Set(),
    resolved = new Set(),
    additions = [];
  async function check() {
    const rows = candidates().filter(
      (c) =>
        byGame.has(c.game) && !attempted.has(c.id) && !resolved.has(c.game),
    );
    const owners = new Map(rows.map((c) => [c.id, byGame.get(c.game)]));
    if (!rows.length) return;
    const queue = rows.map(({ id }) => {
      attempted.add(id);
      const g = owners.get(id);
      return [g.league, g.home + " vs " + g.away, id, g.date];
    });
    const good = await verify(queue, () => {});
    const passed = new Set(good.map((r) => r.id));
    for (const [league, title, id, date] of queue) {
      if (!passed.has(id)) continue;
      const g = owners.get(id);
      resolved.add(g.id);
      additions.push({
        league,
        title,
        id,
        date,
        fixtureId: g.id,
        season: g.season,
        round: g.round,
      });
    }
  }
  await check();
  const remaining = games.filter((g) => !resolved.has(g.id));
  if (remaining.length) {
    await searchAgain(remaining);
    await check();
  }
  return { additions, checked: attempted.size };
}
