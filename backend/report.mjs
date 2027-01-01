import { all } from "./store.mjs";
import { publish, seed, read } from "./publish.mjs";
seed();
publish();
console.table(
  Object.entries(read(".local/coverage.json")).map(
    ([group, { played, available }]) => ({ group, played, available }),
  ),
);
console.log(
  "Club channels",
  all("SELECT count(channel) linked,count(*) total FROM clubs")[0],
);
console.log("See .local/coverage.json for missing fixtures.");
