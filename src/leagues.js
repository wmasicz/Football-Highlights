const names = {
  "Premier League": ["English Premier League", "Premier League"],
  "La Liga": ["Spanish La Liga", "La Liga", "LaLiga"],
  Bundesliga: ["German Bundesliga", "Bundesliga"],
  "Serie A": ["Italian Serie A", "Serie A"],
  "Ligue 1": ["French Ligue 1", "Ligue 1"],
  Ekstraklasa: ["Polish Ekstraklasa", "Ekstraklasa"],
  "Primeira Liga": ["Portuguese Primeira Liga", "Primeira Liga"],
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
    if (league) videos.set(row.id, { ...row, league });
  }
  const byLeague = new Map(leagues.map((name) => [name, []]));
  const seen = new Set();
  for (const m of [...videos.values()].sort((a, b) =>
    (b.date || "").localeCompare(a.date || ""),
  )) {
    const key = JSON.stringify([
      m.league,
      m.title.toLowerCase().trim(),
      m.date,
    ]);
    if (seen.has(key)) continue;
    seen.add(key);
    const group = byLeague.get(m.league);
    if (group.length < 20) group.push(m);
  }
  return [...byLeague.values()]
    .flat()
    .sort((a, b) => (b.date || "").localeCompare(a.date || ""));
}
