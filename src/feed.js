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
        src: "https://www.youtube-nocookie.com/embed/" + id,
        link: "https://www.youtube.com/watch?v=" + id,
      },
    ],
  };
}

function archive(row) {
  const videos = row.videos.flatMap((v) => {
    const src = v.embed.match(
      /src=['"](https:\/\/www\.scorebat\.com\/embed\/v\/[^'"]+)['"]/,
    )?.[1];
    return src ? [{ src, link: src, title: v.title }] : [];
  });
  if (videos.length)
    return {
      id: videos[0].src.split("/")[5],
      title: row.title,
      league: row.competition,
      image: row.thumbnail,
      date: row.date.slice(0, 10),
      videos,
    };
}

const cache = new Map();
export async function feed(date) {
  const saved = cache.get(date);
  if (saved && Date.now() - saved.time < 600000) return saved.rows;
  const response = await fetch(
    date === "archive"
      ? "https://www.scorebat.com/video-api/v3/"
      : "https://www.thesportsdb.com/api/v1/json/123/eventshighlights.php?s=Soccer&d=" +
          date,
    { signal: AbortSignal.timeout(12000) },
  );
  if (!response.ok) throw Error(response.status);
  const data = await response.json();
  const items = date === "archive" ? data.response : data.tvhighlights;
  if (items !== null && !Array.isArray(items)) throw Error("Format");
  const rows = (items || [])
    .map((r) => (date === "archive" ? archive(r) : recent(r, date)))
    .filter(Boolean);
  cache.set(date, { time: Date.now(), rows });
  return rows;
}
