export function stampAdditions(
  previous,
  rows,
  timestamp = new Date().toISOString(),
) {
  const byId = new Map(previous.map((m) => [m.id, m]));
  const byFixture = new Map(
    previous.filter((m) => m.fixtureId).map((m) => [String(m.fixtureId), m]),
  );
  for (const row of rows) {
    const prior = byFixture.get(String(row.fixtureId)) ?? byId.get(row.id);
    if (!prior) row.addedAt = timestamp;
    else if (prior.addedAt) row.addedAt = prior.addedAt;
  }
  return rows;
}
