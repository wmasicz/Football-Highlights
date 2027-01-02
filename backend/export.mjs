import { createHash } from "node:crypto";
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";

export function snapshot() {
  const read = (name) =>
    JSON.parse(
      readFileSync("src/" + name + ".json", "utf8").replace(/^\uFEFF/, ""),
    );
  const matches = read("catalogue");
  if (!matches.length || matches.some((m) => !m.id || !m.title || !m.league))
    throw Error("Invalid catalogue");
  const ready = new Set(matches.map((m) => m.fixtureId));
  const pending = read("awaiting").filter(
    (m) =>
      !ready.has(m.fixtureId) &&
      Date.parse(m.since ?? m.date) > Date.now() - 48 * 3600000,
  );
  const version = createHash("sha256")
    .update(JSON.stringify([matches, pending]))
    .digest("hex")
    .slice(0, 20);
  return {
    "matches.json": JSON.stringify({ version, matches, pending }),
    "version.json": JSON.stringify({ version, count: matches.length }),
  };
}
if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  mkdirSync("dist/data", { recursive: true });
  for (const [name, data] of Object.entries(snapshot()))
    writeFileSync("dist/data/" + name, data);
}
