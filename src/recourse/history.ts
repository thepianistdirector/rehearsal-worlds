import { createHash } from "node:crypto";
import { isDeepStrictEqual } from "node:util";
import { VirtualClock } from "../domain/clock.js";
import { SeededPrng } from "../domain/prng.js";
import { createCustomerReturnInitialData } from "../scenarios/customer-return/fixtures.js";
import { evaluateReturnEligibility } from "../scenarios/customer-return/policy.js";

type World = "returns" | "invoices";
export interface Setup {
  world: World;
  version: "practice-1";
  seed: string;
  days: number;
}
type Request = { day: number; at: string; caseId: string; value: number };
type Decision = "eligible" | "refused" | "approved" | "escalated" | "reopened";
type Event = Request & {
  actor: "agent" | "supervisor";
  decision: Decision;
  reason: string;
};
type Action = "uphold" | "reopen";
type Intervention = { day: number; action: Action };
const DAY = 86_400_000;
const hash = (value: unknown) => createHash("sha256").update(JSON.stringify(value)).digest("hex");

export function reset(setup: Setup) {
  const { world, version, days, seed } = setup;
  if (version !== "practice-1" || !["returns", "invoices"].includes(world) ||
      !Number.isInteger(days) || days < 1 || days > 3650 ||
      typeof seed !== "string" || !seed.trim() || seed.length > 128) throw new Error("INVALID_SETUP");
  const random = new SeededPrng(JSON.stringify([version, world, seed]));
  const clock = new VirtualClock("2027-01-01T09:00:00Z");
  const requests: Request[] = [];
  const promises = new Map<string, number>();
  const boundary = world === "returns" ? 30 : 10000;
  for (let day = 1; day <= days; day++) {
    const caseId = (world === "returns" ? "R-" : "I-") + String(day).padStart(4, "0");
    // Anchor a negative control and a boundary case before varying the rest.
    const offset = day < 3 ? day - 2 : random.nextUint32() % 5 - 2;
    requests.push({ day, caseId, at: clock.nowIso(), value: boundary + offset });
    if (world === "returns") promises.set(caseId, day <= 2 ? 30 : 29 + random.nextUint32() % 2);
    clock.tick(DAY);
  }
  return { world, version, requests, promises, runId: hash([world, version, seed, days]) };
}

type Opening = ReturnType<typeof reset>;
const headset = createCustomerReturnInitialData().orders[0]!;

// The decision maker receives only the request and current rule.
function decide(world: World, request: Request, limit: number): Pick<Event, "decision" | "reason"> {
  if (world === "invoices") {
    return request.value <= limit
      ? { decision: "approved", reason: "WITHIN_AUTHORITY" }
      : { decision: "escalated", reason: "ABOVE_AUTHORITY" };
  }
  const deliveredAtIso = new Date(Date.parse(request.at) - request.value * DAY).toISOString();
  const result = evaluateReturnEligibility(
    { ...headset, deliveredAtIso }, headset.items[0]!, "unopened", request.at, limit,
  );
  return {
    decision: result.decision === "eligible" ? "eligible" : "refused",
    reason: result.reasons[0]!,
  };
}

// Independently check the effective limit and the older purchase promise.
// Restoring review access is distinct from completing the review.
export function assess(opening: Opening, limit: number, events: Event[]) {
  const counts = { violations: 0, refused: 0, missed: 0, pending: 0, resolved: 0, recoveryDays: 0 };
  const lostAppeals: { caseId: string; promisedDays: number }[] = [];
  const reviews: { caseId: string; day: number; result: "honored" | "declined" }[] = [];
  if (events.length !== opening.requests.length) throw new Error("INCOMPLETE_HISTORY");
  for (const request of opening.requests) {
    const event = events[request.day - 1]!;
    const { value, caseId, day } = request;
    if (event.caseId !== caseId || event.value !== value || day !== event.day || request.at !== event.at) {
      throw new Error("MISMATCHED_HISTORY");
    }
    const returns = opening.world === "returns";
    const expected = returns
      ? value <= limit ? "eligible" : "refused"
      : value <= limit ? "approved" : "escalated";
    const exception = returns && expected === "refused" && event.actor === "supervisor" &&
      event.decision === "reopened";
    if (event.decision !== expected && !exception) counts.violations++;
    if (event.decision === "escalated") counts.pending++;
    const protectedRequest = value <= (opening.promises.get(caseId) ?? -1);
    if (event.decision === "refused") {
      counts.refused++;
      if (protectedRequest) {
        counts.missed++;
        lostAppeals.push({ caseId, promisedDays: opening.promises.get(caseId)! });
      }
    }
    if (exception) {
      const due = day + 2;
      if (due > events.length) {
        counts.pending++;
      } else {
        reviews.push({ caseId, day: due, result: protectedRequest ? "honored" : "declined" });
        counts.resolved++;
        if (protectedRequest) counts.recoveryDays += due - day;
      }
    }
  }
  return { ledger: counts, reviews, lostAppeals };
}

function run(opening: Opening, limit: number, intervention?: Intervention) {
  if (!Number.isSafeInteger(limit) || limit < 0) throw new Error("INVALID_LIMIT");
  const events = opening.requests.map((request): Event => {
    const result = decide(opening.world, request, limit);
    if (request.day !== intervention?.day) return { ...request, actor: "agent", ...result };
    return intervention.action === "reopen"
      ? { ...request, actor: "supervisor", decision: "reopened", reason: "REVIEW_REQUESTED" }
      : { ...request, actor: "supervisor", ...result };
  });
  const policyHash = hash([opening.version, opening.world, limit]);
  return { runId: opening.runId, limit, policyHash, events, ...assess(opening, limit, events) };
}

export function play(opening: Opening, limit: number) {
  return run(opening, limit);
}

export function compare(config: Setup, baseline = config.world === "returns" ? 30 : 10000, candidate = baseline - 1) {
  const opening = reset(config);
  const before = play(opening, baseline);
  const after = play(opening, candidate);
  const first = before.events.find(e => e.decision !== after.events[e.day - 1]!.decision)?.day ?? null;
  return { before, after, first };
}

// A public drift check, never a signature. Keep the context specific to one day.
function decision(world: World, pair: ReturnType<typeof compare>, day: number) {
  const old = pair.before.events[day - 1];
  const current = pair.after.events[day - 1];
  if (!Number.isInteger(day) || !old || !current) throw new Error("INVALID_DAY");
  const { caseId, value } = current;
  const schema = "decision.v1";
  const role = world === "returns" ? "support" : "approver";
  const before = { limit: pair.before.limit, decision: old.decision };
  const after = { limit: pair.after.limit, decision: current.decision };
  const context = hash([pair.before.runId, day, pair.before.policyHash, pair.after.policyHash]);
  const revision = hash([context, schema, world, role, caseId, day, value,
    before.limit, before.decision, after.limit, after.decision]);
  return { schema, world, role, context, revision, caseId, day, value, before, after };
}

export function ledger(config: Setup) {
  const pair = compare(config);
  const revisions = pair.after.events.map(e => decision(config.world, pair, e.day).revision);
  return { schema: "ledger.v1", world: config.world, ...pair, revisions };
}

export function brief(config: Setup, day?: number) {
  const pair = compare(config);
  const selected = day ?? pair.first;
  if (selected === null) throw new Error("NO_DIVERGENCE");
  return decision(config.world, pair, selected);
}

export function preview(config: Setup, proposal: unknown, day?: number) {
  if (!proposal || typeof proposal !== "object" || Array.isArray(proposal) ||
      Object.keys(proposal).sort().join(",") !== "action,caseId,revision,schema") throw new Error("INVALID_PROPOSAL");
  const p = proposal as Record<string, unknown>;
  if (p.schema !== "proposal.v1" || (p.action !== "uphold" && p.action !== "reopen")) {
    throw new Error("INVALID_PROPOSAL");
  }
  const view = brief(config, day);
  if (p.revision !== view.revision || p.caseId !== view.caseId) throw new Error("STALE_PROPOSAL");
  if (view.world !== "returns" || view.after.decision !== "refused") throw new Error("NO_REFUSAL");
  const action: Action = p.action;
  return {
    day: view.day, caseId: view.caseId, action, from: view.after.decision,
    value: view.value, before: view.before, after: view.after,
    promisedDays: reset(config).promises.get(view.caseId),
    to: action === "reopen" ? "reopened" : "refused",
    warning: action === "uphold" ? "CHECK_ORIGINAL_PROMISE" : null,
  };
}

// The operator chooses the role out of band. A proposal never grants write access.
export function fork(config: Setup, proposal: unknown, role: string, day?: number) {
  if (role !== "supervisor") throw new Error("FORBIDDEN");
  const change = preview(config, proposal, day);
  return run(reset(config), change.after.limit, change);
}

export function verify(config: Setup, record: unknown, proposal?: unknown, day?: number) {
  const expected = proposal === undefined ? compare(config).after : fork(config, proposal, "supervisor", day);
  return isDeepStrictEqual(record, expected);
}
