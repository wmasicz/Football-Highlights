import { canonical } from "./search.js";
const names = {
  "Premier League": ["English Premier League", "Premier League"],
  "La Liga": ["Spanish La Liga", "La Liga", "LaLiga"],
  Bundesliga: ["German Bundesliga", "Bundesliga"],
  "Serie A": ["Italian Serie A", "Serie A"],
  "Ligue 1": ["French Ligue 1", "Ligue 1"],
  Ekstraklasa: ["Polish Ekstraklasa", "Ekstraklasa"],
  "Champions League": ["UEFA Champions League", "Champions League"],
  "Europa League": ["UEFA Europa League", "Europa League"],
  "Conference League": [
    "UEFA Conference League",
    "UEFA Europa Conference League",
    "Conference League",
  ],
};
export const leagues = Object.keys(names);
export function leagueName(input) {
  return leagues.find((l) => names[l].includes(input?.trim()));
}
export function catalogue(rows) {
  const videos = new Map();
  for (const row of rows) {
    const league = leagueName(row.league);
    if (league && row.id) videos.set(row.id, { ...row, league });
  }
  const fixtures = new Map();
  for (const m of videos.values()) {
    const key = JSON.stringify([
      m.league,
      m.title.split(" vs ").map(canonical).join(" vs ").toLowerCase().trim(),
      m.date,
    ]);
    if (!fixtures.get(key)?.id) fixtures.set(key, m);
  }
  return [...fixtures.values()].sort((a, b) =>
    (b.date || "").localeCompare(a.date || ""),
  );
}
