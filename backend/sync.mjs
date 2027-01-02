import { refreshUEFA } from "./uefa.mjs";
import { spawn } from "node:child_process";
import { db } from "./store.mjs";
import { scheduler } from "./scheduler.mjs";
const jobs = scheduler(db);
const watch = process.argv.includes("--watch");
function stage(script, ...args) {
  return new Promise((resolve, reject) => {
    const child = spawn(
      process.execPath,
      ["backend/" + script + ".mjs", ...args],
      {
        stdio: "inherit",
        windowsHide: true,
      },
    );
    child.once("error", reject);
    child.once("exit", (code) => resolve(code));
  });
}
async function refresh() {
  const time = Date.now();
  if (!jobs.start(time, !watch)) return;
  const timer = setInterval(() => jobs.heartbeat(time, Date.now()), 60000);
  let ok = false;
  try {
    const now = new Date();
    await refreshUEFA(now.getFullYear() + Number(now.getMonth() >= 6));
    const failed = [];
    for (const [script, ...args] of [
      ["fixtures"],
      ["handles"],
      ["channels", "--recent"],
      ["broadcasts", "--recent"],
      ["process"],
    ]) {
      if ((await stage(script, ...args)) !== 0) failed.push(script);
    }
    if (failed.length) throw Error("Incomplete sync: " + failed.join(", "));
    ok = true;
  } finally {
    clearInterval(timer);
    jobs.finish(time, Date.now(), ok);
  }
}
do {
  try {
    await refresh();
  } catch (e) {
    console.error(e);
    if (!watch) process.exitCode = 1;
  }
  if (watch) await new Promise((r) => setTimeout(r, 300000));
} while (watch);
