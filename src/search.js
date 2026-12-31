export const normalize = (value) =>
  value
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replaceAll("ł", "l")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
export const canonical = (name) =>
  name === "Deportivo La Coruña" ? "Deportivo de A Coruña" : name;
const aliases = {
  "Paris Saint-Germain": ["psg", "paris saint germain"],
  "Manchester United": ["man utd", "man united", "manchester utd", "mufc"],
  "Manchester City": ["man city", "mcfc"],
  "Borussia Dortmund": ["bvb"],
  Barcelona: ["barca", "fcb", "fc barcelona"],
  "Bayern Munich": ["bayern munchen"],
  "Tottenham Hotspur": ["spurs"],
  "Atlético Madrid": ["atleti"],
  "Inter Milan": ["internazionale"],
  Köln: ["cologne", "koeln"],
  Juventus: ["juve"],
  "Athletic Bilbao": ["athletic club"],
  "Real Madrid": ["los blancos"],
  "Deportivo de A Coruña": ["deportivo la coruna"],
};
export function teamMatches(team, query) {
  const name = canonical(team);
  return [name, ...(aliases[name] || [])].some((label) =>
    normalize(label).includes(query),
  );
}
export function fixtureMatches(title, raw) {
  const q = normalize(raw);
  if (!q) return !raw.trim();
  const [a, b] = title.split(" vs ");
  if (teamMatches(a, q) || teamMatches(b, q)) return true;
  const words = q.split(" ").filter((word) => !["vs", "v"].includes(word));
  return words.slice(1).some((_, i) => {
    const left = words.slice(0, i + 1).join(" "),
      right = words.slice(i + 1).join(" ");
    return (
      (teamMatches(a, left) && teamMatches(b, right)) ||
      (teamMatches(b, left) && teamMatches(a, right))
    );
  });
}
