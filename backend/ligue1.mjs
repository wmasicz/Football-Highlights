const highlights = new Map([
  [
    "2489561",
    [
      "2026-11-28",
      "Angers",
      "Lens",
      2640658,
      "medium_LIGUE_1_2026_24_J12_2640658_highlight_Match_french_vdef_0e526cdb7c",
    ],
  ],
  [
    "2489521",
    [
      "2026-10-17",
      "Troyes",
      "Lens",
      2640621,
      "medium_media_130267566_1792358714_3670ed378f",
    ],
  ],
  [
    "2489498",
    [
      "2026-09-19",
      "Angers",
      "Troyes",
      2640595,
      "medium_LIGUE_1_2026_24_J05_2640595_highlight_Match_french_vdef_20260920_7bd198633c",
    ],
  ],
  [
    "2489477",
    [
      "2026-08-29",
      "Auxerre",
      "Angers",
      2640568,
      "medium_LIGUE_1_2026_24_J02_2640568_highlight_Match_french_vdef_20260830_3d5a44711c",
    ],
  ],
  [
    "2489469",
    ["2026-08-22", "Lens", "Auxerre", 2640562, "small_thumbnail_1710321c34"],
  ],
]);

export function ligue1Embed(game) {
  const match = highlights.get(game.id);
  if (!match || game.video || game.league !== "Ligue 1") return null;
  const [date, home, away, video, thumbnail] = match;
  if (date !== game.date || home !== game.home || away !== game.away)
    return null;
  return {
    id: "ligue1-" + video,
    embed: "https://ligue1.com/en/videos/l1_video_content_MH" + video,
    image:
      "https://s3.eu-west-3.amazonaws.com/ligue1.image/cms/" +
      thumbnail +
      ".webp",
  };
}
