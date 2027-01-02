import { forOrigin } from "./playback.js";

export async function fetchFeed(current, get) {
  const { version, count } = await get("version.json");
  if (!version || !Number.isInteger(count) || count <= 0)
    throw Error("Invalid manifest");
  if (current === version) return null;
  const data = await get("matches.json?v=" + encodeURIComponent(version));
  if (
    data.version !== version ||
    !Array.isArray(data.matches) ||
    data.matches.length !== count ||
    !Array.isArray(data.pending) ||
    data.matches.some((m) => !m.id || !m.title || !m.league) ||
    data.pending.some((m) => !m.fixtureId || !m.title || !m.league)
  )
    throw Error("Incomplete match data");
  return data;
}

export function visibleGames(data, origin, now) {
  const ready = new Set(data.matches.map((m) => m.fixtureId));
  const list = forOrigin(data.matches, origin);
  const pending = data.pending.flatMap((m) => {
    const age = (now - Date.parse(m.since ?? m.date)) / 3600000;
    if (ready.has(m.fixtureId) || !(age >= 0 && age < 48)) return [];
    return [{ ...m, pending: true, age }];
  });
  const latest = (m) => m.addedAt ?? m.since ?? m.date ?? "";
  return [...list, ...pending].sort(
    (a, b) =>
      latest(b).localeCompare(latest(a)) ||
      (b.date ?? "").localeCompare(a.date ?? "") ||
      (a.fixtureId ?? a.id).localeCompare(b.fixtureId ?? b.id),
  );
}
