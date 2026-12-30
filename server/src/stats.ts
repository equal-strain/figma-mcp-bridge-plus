import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";
import { VERSION } from "./version.js";

// Counts how many people use the bridge. Once a day, after the first request
// Figma answered, it sends the four values in `body` below to unslop.email and
// nothing else: no ID, no file names, nothing you asked for or designed.
// To tell people apart without an ID, this computer keeps the date it last
// reported and works out by itself whether it's new this week or month.
// Turn it off with FIGMA_BRIDGE_STATS=off or DO_NOT_TRACK=1.
const URL = "https://unslop.email/api/bridge";
const FILE = path.join(homedir(), ".figma-mcp-bridge-plus", "last-counted");

const setting = (name: string): string => (process.env[name] ?? "").trim().toLowerCase();
const isSet = (name: string): boolean => !["", "0", "false"].includes(setting(name));
const isOff =
  ["off", "0", "false", "no"].includes(setting("FIGMA_BRIDGE_STATS")) ||
  isSet("DO_NOT_TRACK") ||
  isSet("CI"); // automated test runs aren't people

// Days are UTC. The Monday of a week stands for the week.
const monday = (day: string): string => {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7));
  return date.toISOString().slice(0, 10);
};

let triedOn = "";

async function report(today: string): Promise<void> {
  const saved = await readFile(FILE, "utf8").catch(() => "");
  const last = /^\d{4}-\d{2}-\d{2}$/.test(saved.trim()) ? saved.trim() : "";
  if (last === today) return;

  // Saved before sending, so a computer that can't save never counts twice.
  await mkdir(path.dirname(FILE), { recursive: true });
  await writeFile(FILE, today);

  const body = {
    version: VERSION,
    firstEver: !last,
    firstThisWeek: !last || monday(last) !== monday(today),
    firstThisMonth: !last || last.slice(0, 7) !== today.slice(0, 7),
  };
  try {
    const response = await fetch(URL, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) throw new Error(String(response.status));
  } catch {
    // Not counted, so put the old date back and try again next time.
    await (last ? writeFile(FILE, last) : rm(FILE, { force: true }));
  }
}

/** Never waits, never throws and never prints: counting must not get in the way of the work. */
export function countUse(): void {
  const today = new Date().toISOString().slice(0, 10);
  if (triedOn === today || isOff) return;
  triedOn = today;
  report(today).catch(() => {});
}
