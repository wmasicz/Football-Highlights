import { normalize } from "../src/search.js";

const labels = {
  "Nacional de Madeira": "nacional",
  "Sporting CP": "sporting",
  "Académico de Viseu": "academico",
  "Estoril Praia": "estoril",
  "Vitória de Guimarães": "vitoria sc",
  Porto: "fc porto",
};
const slug = (team) => (labels[team] ?? normalize(team)).replaceAll(" ", "-");

export function vsportsClip(game, url, image, seconds) {
  if (!Number.isFinite(seconds) || seconds < 60 || seconds >= 1800) return;
  return vsportsCandidate(game, url, image);
}
export function vsportsCandidate(game, url, image) {
  if (game.league !== "Primeira Liga") return;
  const prefix =
    "https://vsports.pt/vsports/embd/liga-portugal-betclic-" +
    game.round +
    "-j-resumo-" +
    slug(game.home) +
    "-";
  if (!url.startsWith(prefix)) return;
  const parts = url
    .slice(prefix.length)
    .match(/^(\d+)-(\d+)-([a-z0-9-]+)-(\d+)\?autostart=false$/);
  if (!parts || parts[3] !== slug(game.away)) return;
  if (
    !image?.startsWith(
      "https://vsports-images.ams3.cdn.digitaloceanspaces.com/images/thumbnails/",
    ) ||
    !image.includes("/" + parts[4] + "_")
  )
    return;
  return { id: "vsports-" + parts[4], embed: url, image };
}
