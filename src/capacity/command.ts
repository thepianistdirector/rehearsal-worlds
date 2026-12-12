import { readFileSync } from "node:fs";
import { example, experiment, fromLedger } from "./queue.js";

export function run(args: string[]) {
  const flags = new Map<string, string>();
  for (let i = 0; i < args.length; i++) {
    const key = args[i]!;
    if (flags.has(key)) throw new Error("DUPLICATE_OPTION");
    if (key === "--fail-on-displacement" || key === "--json") {
      flags.set(key, "yes");
      continue;
    }
    const value = args[++i];
    if (!["--ledger", "--slots", "--prioritize"].includes(key) || !value || value.startsWith("--")) {
      throw new Error("INVALID_OPTION");
    }
    flags.set(key, value);
  }
  const file = flags.get("--ledger");
  const source = file ? fromLedger(JSON.parse(readFileSync(file, "utf8"))) : example();
  const priority = flags.get("--prioritize");
  const slots = Number(flags.get("--slots") ?? (priority ? 1 : 2));
  const pair = experiment(source, slots, priority);
  const { before, after, firstDifference, gained, displaced } = pair;
  const code = flags.has("--fail-on-displacement") && displaced.length ? 2 : 0;
  const describe = (result: typeof before) =>
    `${result.honored} honored · ${result.declined} declined · ${result.pending} pending (${result.protectedPending} promised)`;
  const summary = [
    `OPERATOR REVIEW   ${source.days} simulated days · ${source.arrivals.length} changed refusals`,
    `Weekly slots   1 → ${slots} · Priority ${priority ?? "none"}`,
    "Original       " + describe(before),
    "Alternative    " + describe(after),
    firstDifference === null ? "No scheduling difference" : "First scheduling difference on day " + firstDifference,
    "Newly honored  " + (gained.join(", ") || "none"),
    "Displaced      " + (displaced.join(", ") || "none"),
    "Inspect --json for each wait and decision. Pending cases may recover after the cutoff.",
  ].join("\n");
  return { code, output: flags.has("--json") ? JSON.stringify(pair, null, 2) : summary };
}
