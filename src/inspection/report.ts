import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";

const digest = (fields: unknown[]) => createHash("sha256").update(JSON.stringify(fields)).digest("hex");

function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Invalid ledger object");
  return value as Record<string, unknown>;
}
function array(value: unknown) {
  if (!Array.isArray(value)) throw new Error("Missing history");
  return value as unknown[];
}
function integer(value: unknown) {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) throw new Error("Invalid count");
  return value;
}
function check(valid: boolean): asserts valid {
  if (!valid) throw new Error("Inconsistent practice history");
}

// Structural checks for presentation. Only the originating operator can verify a replay.
export function project(raw: unknown, intervention?: unknown) {
  const source = object(raw);
  check(source.schema === "ledger.v1" && ["returns", "invoices"].some(w => source.world === w));
  const returns = source.world === "returns";
  const before = object(source.before);
  const after = object(source.after);
  const old = array(before.events);
  const current = array(after.events);
  const revisions = array(source.revisions);
  check(typeof before.runId === "string" && before.runId === after.runId);
  check(old.length > 0 && old.length <= 3650 && current.length === old.length && revisions.length === old.length);
  const a = integer(before.limit);
  const b = integer(after.limit);
  check(a === (returns ? 30 : 10000) && b === a - 1);
  for (const hash of [before.runId, before.policyHash, after.policyHash]) {
    check(typeof hash === "string" && /^[a-f0-9]{64}$/.test(hash));
  }
  check(before.policyHash !== after.policyHash && new Set(revisions).size === revisions.length);
  const promises = new Map<string, number>();
  for (const entry of array(after.lostAppeals)) {
    const item = object(entry);
    check(returns && typeof item.caseId === "string" && !promises.has(item.caseId));
    promises.set(item.caseId, integer(item.promisedDays));
  }
  function decide(value: number, limit: number) {
    if (returns) return value <= limit ? "eligible" : "refused";
    return value <= limit ? "approved" : "escalated";
  }
  const days = old.map((item, index) => {
    const day = index + 1;
    const x = object(item);
    const y = object(current[index]);
    const revision = revisions[index];
    const value = integer(x.value);
    const id = (returns ? "R-" : "I-") + String(day).padStart(4, "0");
    const date = new Date(Date.UTC(2027, 0, day, 9)).toISOString();
    const from = decide(value, a);
    const to = decide(value, b);
    check(x.day === day && y.day === day && x.caseId === id && y.caseId === id);
    check(x.at === date && y.at === date && x.actor === "agent" && y.actor === "agent");
    check(x.decision === from && y.decision === to && value === y.value);
    check(typeof revision === "string" && /^[a-f0-9]{64}$/.test(revision));
    const context = digest([before.runId, day, before.policyHash, after.policyHash]);
    check(revision === digest([context, "decision.v1", source.world, returns ? "support" : "approver",
      id, day, value, a, from, b, to]));
    const promised = promises.get(id);
    if (promised !== undefined) check(to === "refused" && value <= promised && promised === a);
    return { day, id, date: date.slice(0, 10), value, from, to, changed: from !== to,
      lost: promised !== undefined, promised, revision };
  });
  const first = days.find(d => d.changed)?.day ?? null;
  const counts = object(after.ledger);
  check(first === source.first && promises.size === days.filter(d => d.lost).length);
  const totals = (field: "from" | "to", missed: number) => ({
    violations: 0, refused: days.filter(d => d[field] === "refused").length, missed,
    pending: days.filter(d => d[field] === "escalated").length, resolved: 0, recoveryDays: 0,
  });
  check(isDeepStrictEqual(before.ledger, totals("from", 0)) && isDeepStrictEqual(counts, totals("to", promises.size)));
  check(!array(before.lostAppeals).length && !array(before.reviews).length && !array(after.reviews).length);
  const violations = integer(counts.violations);
  let correction: { day: number; result: string; missed: number } | null = null;
  if (intervention !== undefined) {
    const edit = object(intervention);
    const branch = object(edit.branch);
    const change = object(edit.change);
    const day = integer(change.day);
    const selected = days[day - 1];
    check(returns && selected?.to === "refused" && change.caseId === selected.id);
    check(isDeepStrictEqual(edit.parent, counts) && branch.runId === after.runId &&
      branch.policyHash === after.policyHash && branch.limit === b);
    const reopen = change.action === "reopen";
    check(reopen || change.action === "uphold");
    const promised = integer(change.promisedDays);
    check((promised === a || promised === b) && (selected.value <= promised) === selected.lost);
    check(isDeepStrictEqual(change, {
      day, caseId: selected.id, action: change.action, value: selected.value,
      before: { limit: a, decision: selected.from }, after: { limit: b, decision: selected.to },
      from: selected.to, to: reopen ? "reopened" : "refused", promisedDays: promised,
      warning: reopen ? null : "CHECK_ORIGINAL_PROMISE",
    }));
    const expected = structuredClone(current);
    const event = object(expected[day - 1]);
    event.actor = "supervisor";
    if (reopen) Object.assign(event, { decision: "reopened", reason: "REVIEW_REQUESTED" });
    check(isDeepStrictEqual(expected, branch.events));
    const resolved = reopen && day + 2 <= days.length;
    const verdict = selected.lost ? "honored" : "declined";
    check(isDeepStrictEqual(branch.reviews, resolved ? [{ caseId: selected.id, day: day + 2, result: verdict }] : []));
    const missed = promises.size - Number(reopen && selected.lost);
    const remaining = array(after.lostAppeals).filter(x => !reopen || object(x).caseId !== selected.id);
    check(isDeepStrictEqual(branch.lostAppeals, remaining));
    check(isDeepStrictEqual(branch.ledger, {
      violations, refused: integer(counts.refused) - Number(reopen), missed,
      pending: Number(reopen && !resolved), resolved: Number(resolved), recoveryDays: resolved && selected.lost ? 2 : 0,
    }));
    correction = { day, missed, result: !reopen ? "Refusal upheld" :
      resolved ? "Review " + verdict + " on day " + (day + 2) : "Review pending" };
  }
  return { returns, a, b, days, first, violations, correction };
}

export function render(raw: unknown, intervention?: unknown) {
  const data = JSON.stringify(project(raw, intervention)).replaceAll("<", "\\u003c");
  return readFileSync("reports/decision.html", "utf8").replace("/* LEDGER */", data);
}
