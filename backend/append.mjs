import { catalogue } from "../src/leagues.js";

// A partial response, expired cache or regional playback failure must never
// remove a previously published match or replace its reviewed alternatives.
export function appendVerified(previous, candidates) {
  const fixtures = new Set(previous.map((r) => r.fixtureId).filter(Boolean));
  const videos = new Set(
    previous.flatMap((r) => [r.id, ...(r.alternatives ?? [])]),
  );
  const added = [];
  const fresh = new Map();
  for (const row of candidates) {
    if (
      !row.fixtureId ||
      !/^[\w-]{11}$/.test(row.id) ||
      !row.date ||
      (fixtures.has(row.fixtureId) && !fresh.has(row.fixtureId)) ||
      videos.has(row.id)
    )
      continue;
    fixtures.add(row.fixtureId);
    videos.add(row.id);
    const primary = fresh.get(row.fixtureId);
    if (primary) {
      (primary.alternatives ??= []).push(row.id);
    } else {
      const entry = { ...row };
      if (row.alternatives) entry.alternatives = [...row.alternatives];
      fresh.set(row.fixtureId, entry);
      added.push(entry);
    }
  }
  const combined = catalogue([...previous, ...added]);
  const ids = new Set(combined.map((row) => row.id));
  if (previous.some((row) => !ids.has(row.id)))
    throw Error("Catalogue regression");
  return combined;
}
