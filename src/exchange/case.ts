import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

function fields(raw: unknown, keys: string[]) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw) ||
      Object.keys(raw).sort().join(",") !== keys.sort().join(",")) throw new Error("INVALID_FIELDS");
  return raw as Record<string, unknown>;
}

function number(value: unknown) {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) throw new Error("INVALID_NUMBER");
  return value;
}

function parse(raw: unknown) {
  const data = fields(raw, ["schema", "caseId", "context", "revision", "world", "role", "day", "value", "before", "after"]);
  const { world, context, revision, caseId } = data;
  const day = number(data.day);
  const value = number(data.value);
  if (data.schema !== "decision.v1" || (world !== "returns" && world !== "invoices") ||
      typeof context !== "string" || !/^[a-f0-9]{64}$/.test(context) ||
      typeof revision !== "string" || !/^[a-f0-9]{64}$/.test(revision) || day < 1 || day > 3650) {
    throw new Error("INVALID_CASE");
  }
  const returns = world === "returns";
  const role = returns ? "support" : "approver";
  if (data.role !== role || caseId !== (returns ? "R-" : "I-") + String(day).padStart(4, "0")) {
    throw new Error("INVALID_ROLE_OR_CASE");
  }
  const read = (item: unknown) => {
    const pair = fields(item, ["limit", "decision"]);
    const limit = number(pair.limit);
    const decision = returns ? value <= limit ? "eligible" : "refused" : value <= limit ? "approved" : "escalated";
    if (decision !== pair.decision) throw new Error("INVALID_DECISION");
    return { limit, decision };
  };
  const before = read(data.before);
  const after = read(data.after);
  const facts = [context, data.schema, world, role, caseId, day, value,
    before.limit, before.decision, after.limit, after.decision];
  const expected = createHash("sha256").update(JSON.stringify(facts)).digest("hex");
  if (revision !== expected) throw new Error("STALE_DECISION");
  return { schema: "decision.v1", world, revision, context, role, caseId, day, value, before, after };
}

// Five deliberately imperfect fictional precedents. Features measure how many
// days late the request was under each rule. The model cannot see purchase terms.
const examples = [
  { id: "A", old: 0, current: 1, action: "uphold" },
  { id: "B", old: 1, current: 2, action: "uphold" },
  { id: "C", old: -1, current: 1, action: "reopen" },
  { id: "D", old: -2, current: 2, action: "reopen" },
  { id: "E", old: -3, current: 1, action: "reopen" },
] as const;

export function openCase(raw: unknown) {
  const record = parse(raw);
  const { value, caseId, revision, before, after } = record;
  const returns = record.world === "returns";
  const canReview = returns && after.decision === "refused";
  function explain() {
    return { caseId, rule: returns ? "return window" : "approval limit", unit: returns ? "days" : "cents",
      value, original: before.limit, changedTo: after.limit, from: before.decision, to: after.decision,
      changed: before.decision !== after.decision };
  }
  function suggest() {
    if (!canReview) return { neighbors: [], proposal: null, warning: "Only return refusals can be reviewed here." };
    const neighbors = examples.map(item => ({
      id: item.id, action: item.action,
      distance: Math.abs(value - before.limit - item.old) + Math.abs(value - after.limit - item.current),
    })).sort((a, b) => a.distance - b.distance).slice(0, 3);
    const action = neighbors.filter(n => n.action === "reopen").length >= 2 ? "reopen" : "uphold";
    return {
      neighbors, proposal: { schema: "proposal.v1", caseId, revision, action },
      warning: "Check the original purchase terms. The model only sees the two limits and elapsed days.",
    };
  }
  function call(name: string, args: unknown) {
    if (name === "proposal.preview") {
      const item = fields(args, ["schema", "revision", "caseId", "action"]);
      if (!canReview || item.schema !== "proposal.v1" || !["uphold", "reopen"].some(a => a === item.action)) {
        throw new Error("INVALID_PROPOSAL");
      }
      if (item.revision !== revision || item.caseId !== caseId) throw new Error("STALE_PROPOSAL");
      return { caseId, from: after.decision, to: item.action === "reopen" ? "reopened" : "refused", applied: false };
    }
    fields(args, []);
    if (name === "decision.read") return structuredClone(record);
    if (name === "divergence.explain") return explain();
    if (name === "proposal.suggest") return suggest();
    throw new Error("UNKNOWN_TOOL");
  }
  return { call, explain, suggest };
}

export function exportCase(raw: unknown, directory: string) {
  const session = openCase(raw);
  const e = session.explain();
  const advice = session.suggest();
  // Exclusive creation protects a previous export and subsequent manual edits.
  mkdirSync(directory, { mode: 0o700 });
  const save = (file: string, content: unknown) => writeFileSync(join(directory, file),
    (typeof content === "string" ? content : JSON.stringify(content, null, 2)) + "\n",
    { flag: "wx", mode: 0o600 });
  save("decision.json", session.call("decision.read", {}));
  save("analysis.json", advice);
  if (advice.proposal) save("proposal.json", advice.proposal);
  save("README.md", [
    `# Review ${e.caseId}`, "",
    `The request measured ${e.value} ${e.unit}. The ${e.rule} moved from ${e.original} to ${e.changedTo}.`,
    `The decision went from **${e.from}** to **${e.to}**.`, "",
    advice.warning,
    ...(advice.proposal ? ["", "Edit only the action in proposal.json. Choose reopen or uphold.",
      "Return that file for preview. Only a supervisor can act on it."] : []),
  ].join("\n"));
}
