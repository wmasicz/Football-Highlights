// Official Forest player, used only until a verified YouTube clip is available.
export function clubEmbed(game) {
  if (
    game.video ||
    game.id !== "2494171" ||
    game.date !== "2026-12-30" ||
    game.home !== "Newcastle United" ||
    game.away !== "Nottingham Forest"
  )
    return null;
  const reel = "1118807987837652";
  const url = new URL("https://www.facebook.com/plugins/video.php");
  url.searchParams.set("href", `https://www.facebook.com/reel/${reel}/`);
  url.searchParams.set("show_text", "false");
  url.searchParams.set("width", "720");
  return {
    id: "facebook-" + reel,
    embed: url.href,
    image: "https://i.ytimg.com/vi/qoYNI3Z7rcs/hqdefault.jpg",
  };
}
