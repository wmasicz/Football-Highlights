import { normalize } from "../src/search.js";

const codes = {
  4328: "eng.1",
  4332: "ita.1",
  4335: "esp.1",
  4331: "ger.1",
  4334: "fra.1",
  4422: "pol.1",
};
const boards = new Map();
export function confirmedFinal(match, events) {
  const name = (s) =>
    normalize(s ?? "")
      .replace(/\band\b/g, "")
      .replace(/ +/g, " ")
      .trim();
  return events.some((event) => {
    const status = event.status?.type;
    if (
      !status?.completed ||
      !["STATUS_FULL_TIME", "STATUS_FINAL_AET", "STATUS_FINAL_PEN"].includes(
        status.name,
      )
    )
      return false;
    if (
      event.date?.slice(0, 16) !==
      match.dateEvent + "T" + match.strTime?.slice(0, 5)
    )
      return false;
    const teams = event.competitions?.[0]?.competitors ?? [];
    return ["home", "away"].every((side) => {
      const team = teams.find((t) => t.homeAway === side)?.team;
      const expected = name(
        side === "home" ? match.strHomeTeam : match.strAwayTeam,
      );
      return (
        expected &&
        team &&
        [team.name, team.displayName].some((s) => name(s) === expected)
      );
    });
  });
}
export async function secondaryFinal(match) {
  const code = codes[match.idLeague];
  const kickoff = Date.parse(match.dateEvent + "T" + match.strTime + "Z");
  const elapsed = Date.now() - kickoff;
  if (!code || !(elapsed >= 90 * 60000 && elapsed <= 2 * 86400000))
    return false;
  const url =
    "https://site.api.espn.com/apis/site/v2/sports/soccer/" +
    code +
    "/scoreboard?dates=" +
    match.dateEvent.replaceAll("-", "");
  if (!boards.has(url)) {
    boards.set(url, []);
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(10000) });
      if (!res.ok) throw Error("HTTP " + res.status);
      const data = await res.json();
      if (Array.isArray(data.events)) boards.set(url, data.events);
    } catch (e) {
      console.warn("Secondary results unavailable", code, e.message);
    }
  }
  return confirmedFinal(match, boards.get(url));
}
