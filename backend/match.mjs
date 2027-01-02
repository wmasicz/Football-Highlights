export function channelPath(value) {
  try {
    const url = new URL(/^https?:/.test(value) ? value : "https://" + value);
    if (
      !["www.youtube.com", "youtube.com", "m.youtube.com"].includes(
        url.hostname,
      )
    )
      return;
    const path = url.pathname.match(
      /^\/(?:channel\/(UC[\w-]{22})|(?:user\/|c\/)?@?[\w.-]+)(?:\/|$)/,
    );
    if (path) return path[1] || path[0].replace(/\/$/, "");
  } catch {}
}
const normalize = (s) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/ł/g, "l")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
export function isHighlight(title, duration) {
  return (
    Number.isFinite(duration) &&
    duration > 0 &&
    duration < 45 * 60 &&
    isHighlightTitle(title)
  );
}
export function isHighlightTitle(title) {
  if (/المباراة كاملة|مباراة كاملة|للسيدات|ودية|محاكاة/.test(title)) return false;
  const text =
    " " +
    normalize(
      title
        .replace(/ショートハイライト/g, " Highlights ")
        .replace(/ملخص (?:المباراة|مباراة)/g, " Highlights ")
        .replace(/најбољи моменти/gi, "najbolji momenti"),
    ) +
    " ";
  return (
    / (highlights?|hishlights|hl|skrot|resumo|resumen|resum|resume|laligahighlights|zusammenfassung|sintesi|melhores momentos|najwazniejsze momenty|najciekawsze momenty|sazetak|zostrih|sestrih|samenvatting|sammendrag|samandrag|ozet|rezumat|sammanfattning|hojdepunkter|hoogtepunten|osszefoglalo|najbolji momenti|mac ozeti) /.test(
      text,
    ) &&
    !/ (full match|full game|full replay|match replay|caly mecz|pelny mecz|partido completo|jogo completo|match integral|partita integrale|spiel in voller lange|next gen|u23|u20|u17|futsal|pre season|preseason|preview|women|u21|u19|u18|academy|femenino|femenina|training|friendly) /.test(
      text,
    )
  );
}
export function belongs(game, clubId, title, stamp) {
  const delay = Date.parse(stamp) - Date.parse(game.date);
  if (!Number.isFinite(delay) || delay < 0 || delay > 6 * 86400000)
    return false;
  const text =
    " " +
    normalize(title.replace(/најбољи моменти/gi, "najbolji momenti")) +
    " ";
  if (!isHighlightTitle(title)) return false;
  const opponent = clubId === game.homeId ? game.away : game.home;
  const words = normalize(opponent)
    .split(" ")
    .filter(
      (w) =>
        w.length >= 4 &&
        ![
          "real",
          "city",
          "united",
          "sporting",
          "atletico",
          "club",
          "olympique",
          "borussia",
          "dynamo",
          "deportivo",
          "athletic",
          "manchester",
          "madrid",
          "paris",
          "inter",
        ].includes(w),
    );
  return (
    text.includes(" " + normalize(opponent) + " ") ||
    words.some((w) => text.includes(" " + w + " "))
  );
}

export function publicationMatches(date, stamp, title) {
  const delay = stamp - Date.parse(date);
  if (!Number.isFinite(delay) || delay < 0) return false;
  const [year, month, day] = date.split("-");
  const explicit = title.match(
    /\b(?:\d{4}[.\/-]\d{2}[.\/-]\d{2}|\d{2}[.\/-]\d{2}[.\/-]\d{4})\b/,
  );
  if (!explicit) return delay < 4 * 86400000;
  const value = explicit[0].replace(/[.\/]/g, "-");
  return value === date || value === [day, month, year].join("-");
}
