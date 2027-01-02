import { canonical } from "./search.js";

export const clubs = (m) => m.title.split(" vs ").map(canonical);
export const keyOf = (m) => String(m.fixtureId ?? m.id);
export const follows = (saved, team) => Object.hasOwn(saved, team);
export const involves = (m, team) => clubs(m).includes(team);

export function toggleTeam(saved, team, matches) {
  const next = { ...saved };
  if (follows(saved, team)) delete next[team];
  else
    next[team] = matches
      .filter((m) => !m.pending && involves(m, team))
      .map(keyOf);
  return next;
}

// Snapshot existing fixtures on follow. No reliance on the device clock.
export function isNew(saved, match) {
  return (
    !match.pending &&
    clubs(match).some(
      (t) => follows(saved, t) && !saved[t].includes(keyOf(match)),
    )
  );
}

export function markSeen(saved, matches) {
  const next = { ...saved };
  for (const m of matches) {
    if (m.pending) continue;
    for (const t of clubs(m)) {
      if (follows(next, t) && !next[t].includes(keyOf(m)))
        next[t] = [...next[t], keyOf(m)];
    }
  }
  return next;
}
