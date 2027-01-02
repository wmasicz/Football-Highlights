import { standardHost } from "./playback.js";
export function day(offset = 0, date = new Date()) {
  const d = new Date(date);
  d.setDate(d.getDate() - offset);
  return d.toLocaleDateString("sv-SE");
}

export function recent(row, date) {
  if (!URL.canParse(row.strVideo)) return;
  const url = new URL(row.strVideo);
  const id =
    url.hostname === "youtu.be"
      ? url.pathname.slice(1)
      : /^(www\.|m\.)?youtube\.com$/.test(url.hostname) &&
        url.searchParams.get("v");
  if (!id || !/^[\w-]{11}$/.test(id)) return;
  return {
    id: row.idEvent,
    title: row.strEvent,
    league: row.strLeague,
    date,
    image: row.strThumb || "https://i.ytimg.com/vi/" + id + "/hqdefault.jpg",
    videos: [
      {
        title: "YouTube",
        src: standardHost + "/embed/" + id,
        link: "https://www.youtube.com/watch?v=" + id,
      },
    ],
  };
}
