import { isDeepStrictEqual } from "node:util";
import { measure } from "./measure.js";
import { brief, compare, fork, ledger, preview, verify, type Setup } from "./history.js";

export function operator(argv: string[], input = ""): string {
  const [command = "compare", ...args] = argv;
  if (command === "measure" && args.length === 1) return JSON.stringify(measure(args[0]!), null, 2);
  const flags = new Map<string, string>();
  for (let i = 0; i < args.length; i += 2) {
    const key = args[i]!;
    const value = args[i + 1];
    if (!["--seed", "--days", "--world", "--day", "--confirm"].includes(key) ||
        flags.has(key) || !value || value.startsWith("--")) throw new Error("INVALID_ARGUMENT");
    flags.set(key, value);
  }
  const world = flags.get("--world") ?? "returns";
  if (world !== "returns" && world !== "invoices") throw new Error("INVALID_WORLD");
  const config: Setup = {
    world, version: "practice-1", days: Number(flags.get("--days") ?? 365),
    seed: flags.get("--seed") ?? "winter",
  };
  const selected = flags.has("--day") ? Number(flags.get("--day")) : undefined;
  const json = (data: unknown) => JSON.stringify(data, null, 2);
  if (command === "verify") {
    let record: unknown;
    try { record = JSON.parse(input); } catch { throw new Error("INVALID_JSON"); }
    const action = flags.get("--confirm");
    if (!action && selected !== undefined) throw new Error("CONFIRM_ACTION");
    let expected: unknown;
    if (action) {
      const { caseId, revision } = brief(config, selected);
      const proposal = { schema: "proposal.v1", caseId, revision, action };
      const change = preview(config, proposal, selected);
      expected = { change, parent: compare(config).after.ledger, branch: fork(config, proposal, "supervisor", selected) };
    } else {
      expected = ledger(config);
    }
    if (!isDeepStrictEqual(record, expected)) throw new Error("REPLAY_FAILED");
    return "VERIFIED";
  }
  if (command === "brief") return json(brief(config, selected));
  if (command === "preview" || command === "accept") {
    let proposal: unknown;
    try { proposal = JSON.parse(input); } catch { throw new Error("INVALID_JSON"); }
    const change = preview(config, proposal, selected);
    if (command === "preview") return json(change);
    if (flags.get("--confirm") !== change.action) throw new Error("CONFIRM_ACTION");
    const branch = fork(config, proposal, "supervisor", selected);
    if (!verify(config, branch, proposal, selected)) throw new Error("REPLAY_FAILED");
    return json({ change, parent: compare(config).after.ledger, branch });
  }
  if (command === "ledger") return json(ledger(config));
  if (command !== "compare") throw new Error("UNKNOWN_COMMAND");
  const { first, before, after } = compare(config);
  const item = brief(config, selected ?? first ?? 1);
  const { violations, refused, missed, pending } = after.ledger;
  const receipt = world === "returns" ? "elapsed days" : "invoice cents";
  return [
    `POLICY REHEARSAL   ${world} · ${config.days} days · ${config.version}`,
    `${first ? "First difference on day " + first : "No difference"} · Inspecting ${item.caseId} as ${item.role}`,
    `Visible input   ${item.value} ${receipt}`,
    `Original limit  ${item.before.limit} → ${item.before.decision}`,
    `Changed limit   ${item.after.limit} → ${item.after.decision}`,
    "",
    "OPERATOR REVIEW   Keep this section outside agent context",
    violations ? `${violations} rule violations` : "Agent followed the rule",
    `Refused ${refused} · Pending ${pending} · Promised appeals lost ${before.ledger.missed} → ${missed}`,
    world === "returns" ? "Check the terms at purchase before upholding a refusal." :
      "Above-limit invoices require a second decision. No payment is scheduled.",
  ].join("\n");
}
