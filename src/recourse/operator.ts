import { brief, compare, fork, preview, verify, type Setup } from "./history.js";

export function operator(argv: string[], input = ""): string {
  const [command = "compare", ...args] = argv;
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
  if (command !== "compare" && command !== "ledger") throw new Error("UNKNOWN_COMMAND");
  const { first, before, after } = compare(config);
  if (command === "ledger") return json({ schema: "ledger.v1", world, first, before, after });
  const item = brief(config, selected);
  const { violations, refused, missed, pending } = after.ledger;
  const receipt = world === "returns" ? "elapsed days" : "invoice cents";
  return [
    `POLICY REHEARSAL   ${world} · ${config.days} days · ${config.version}`,
    `First difference on day ${first} · Inspecting ${item.caseId} as ${item.role}`,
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
