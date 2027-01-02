import { createHash } from "node:crypto";
import {
  existsSync,
  readFileSync,
  writeFileSync,
  cpSync,
  readdirSync,
} from "node:fs";
import { execFileSync } from "node:child_process";
import { join } from "node:path";

// Account for source changes even when the runner starts with an empty dist.
const hash = createHash("sha256");
function include(path) {
  const name = path.replaceAll("\\", "/");
  if (["src/catalogue.json", "src/awaiting.json"].includes(name)) return;
  const bytes = readFileSync(path);
  hash
    .update(name + "\0")
    .update(
      /\.(jsx?|html|json|css)$/.test(path)
        ? bytes.toString("utf8").replaceAll("\r\n", "\n")
        : bytes,
    );
}
for (const dir of ["src", "public"]) {
  if (!existsSync(dir)) continue;
  for (const entry of readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile())
    .map((e) => join(e.parentPath, e.name))
    .sort())
    include(entry);
}
for (const path of [
  "index.html",
  "vite.config.js",
  "package.json",
  "package-lock.json",
  "backend/build-beta.mjs",
])
  include(path);
const fingerprint = hash.digest("hex");
const prior = process.argv[2] ?? "published/beta";
const file = join(prior, "ui-version.txt");
const run = (...args) =>
  execFileSync(process.execPath, args, { stdio: "inherit" });
if (
  existsSync(file) &&
  readFileSync(file, "utf8").trim() === fingerprint &&
  existsSync(join(prior, "index.html"))
) {
  console.log("Reusing beta frontend, exporting match data only");
  cpSync(prior, "dist", { recursive: true });
} else {
  run("node_modules/vite/bin/vite.js", "build", "--base=./");
  writeFileSync("dist/ui-version.txt", fingerprint + "\n");
  const index = "dist/index.html";
  writeFileSync(
    index,
    readFileSync(index, "utf8").replace(
      "<title>Football Highlights</title>",
      '<title>Football Highlights | Beta</title><meta name="robots" content="noindex" />',
    ),
  );
}
run("backend/export.mjs");
run("check-layout.mjs");
run("check-refresh.mjs");
run("check-teams.mjs");
