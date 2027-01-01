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
