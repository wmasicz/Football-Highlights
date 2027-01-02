export function seasonRounds(id, latest, highest) {
  const current = Math.max(Number(latest), highest || 0);
  const european = ["4480", "4481", "5071"].includes(id);
  const last = european
    ? id === "5071"
      ? 6
      : 8
    : ["4328", "4335", "4332"].includes(id)
      ? 38
      : 34;
  // A rescheduled match can make the latest result point to an old round.
  const rounds = new Set([current, Number(latest)]);
  if (!european && current < last) rounds.add(current + 1);
  for (let i = Math.min(current, last); i > 0; i--) rounds.add(i);
  return [...rounds];
}

// Rotate incomplete coverage independently of the most recently played rounds.
export function retryRound(rounds, missing, now) {
  const eligible = new Set(rounds.slice(2).map(String));
  return missing
    .filter(
      ({ round, stamp }) =>
        eligible.has(String(round)) && now - stamp >= 86400000,
    )
    .sort((a, b) => a.stamp - b.stamp)[0]?.round;
}

// A postponed fixture can be the latest result even after many later rounds.
// Recover the current round from the saved catalogue on a clean runner.
export function rollingRounds(id, league, latest, previous, now) {
  const prior = previous.filter(
    (row) =>
      row.league === league &&
      row.season === latest.strSeason &&
      Number(row.round) > 0 &&
      Number(row.round) < 50,
  );
  const highest = Math.max(0, ...prior.map((row) => Number(row.round)));
  const rounds = seasonRounds(id, latest.intRound, highest);
  const recent = prior.filter(
    (row) => Date.parse(row.date) >= now - 14 * 86400000,
  );
  const start = Math.min(...recent.map((row) => Number(row.round)));
  // Also cover a completely missing round between two known matchdays.
  return rounds.filter(
    (round, index) =>
      index < 4 || (round >= start && round <= highest && round >= highest - 6),
  );
}
