import { catalogue } from "../src/leagues.js";

// A partial response, expired cache or regional playback failure must never
// remove a previously published match or replace its reviewed alternatives.
export function appendVerified(previous, candidates) {
  const fixtures = new Set(previous.map((r) => r.fixtureId).filter(Boolean));
  const videos = new Set(
    previous.flatMap((r) => [r.id, ...(r.alternatives ?? [])]),
  );
  const added = [];
  for (const row of candidates) {
    if (
      !row.fixtureId ||
      !/^[\w-]{11}$/.test(row.id) ||
      !row.date ||
      fixtures.has(row.fixtureId) ||
      videos.has(row.id)
    )
      continue;
    fixtures.add(row.fixtureId);
    videos.add(row.id);
    added.push(row);
  }
  const combined = catalogue([...previous, ...added]);
  const ids = new Set(combined.map((row) => row.id));
  if (previous.some((row) => !ids.has(row.id)))
    throw Error("Catalogue regression");
  return combined;
}
