import { all, run } from "./store.mjs";
import channels from "./club-channels.json" with { type: "json" };
for (const club of channels) {
  run(
    "UPDATE clubs SET channel=?,checked=? WHERE id=? AND name=? AND channel IS NULL",
    club.channel,
    Date.now(),
    club.id,
    club.name,
  );
}
