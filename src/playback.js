// These club uploads returned YouTube 150 on localhost but played on Pages.
export const pagesOrigin = "https://wmasicz.github.io";
export const standardHost = "https://www.youtube.com";
export const privateHost = "https://www.youtube-nocookie.com";

export function playbackSources(match, search = "") {
  const hosts =
    new URLSearchParams(search).get("player") === "private"
      ? [privateHost]
      : [standardHost, privateHost];
  return [...new Set([match.id, ...(match.alternatives ?? [])])].flatMap((id) =>
    hosts.map((host) => ({ id, host })),
  );
}
export const needsPages = (id) =>
  [
    "f6J5uTffqso",
    "69IQ8q-g1q0",
    "RKdtcQYFBxE",
    "xoungdAL15U",
    "oULx9Q_1kEA",
  ].includes(id);

export function forOrigin(rows, origin) {
  if (origin === pagesOrigin) return rows;
  return rows.flatMap((row) => {
    const sources = [row.id, ...(row.alternatives ?? [])];
    if (!sources.some(needsPages)) return [row];
    const [id, ...alternatives] = sources.filter(
      (source) => !needsPages(source),
    );
    return id ? [{ ...row, id, alternatives }] : [];
  });
}
