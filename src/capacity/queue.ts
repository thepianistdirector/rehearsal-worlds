type Arrival = { caseId: string; day: number };
type Input = {
  runId: string;
  days: number;
  arrivals: Arrival[];
  protectedIds: string[];
};

function check(ok: boolean): asserts ok {
  if (!ok) throw new Error("INVALID_REVIEW_QUEUE");
}

function object(raw: unknown): Record<string, unknown> {
  check(raw !== null && typeof raw === "object" && !Array.isArray(raw));
  return raw as Record<string, unknown>;
}

const id = (day: number) => "R-" + String(day).padStart(4, "0");

// A frozen projection of the public practice-1 spring fixture, days 1–14.
export function example(): Input {
  return { runId: "0f3c4632d5d94b3c7fe318e68921e480c32e1f397297159cb1de3f4125013d59", days: 14,
    arrivals: [2, 3, 7, 14].map(day => ({ day, caseId: id(day) })),
    protectedIds: [2, 3, 7].map(id) };
}

// Use only after the operator has reproduced the original ledger. No seed
// or private label is needed to select the newly refused cases.
export function fromLedger(raw: unknown): Input {
  const source = object(raw);
  check(source.schema === "ledger.v1" && source.world === "returns");
  const before = object(source.before);
  const after = object(source.after);
  const { runId, events, lostAppeals } = after;
  check(typeof runId === "string" && /^[a-f0-9]{64}$/.test(runId) && before.runId === runId);
  check(before.limit === 30 && after.limit === 29 && Array.isArray(before.events) && Array.isArray(events));
  check(events.length > 0 && events.length <= 3650 && before.events.length === events.length);
  const arrivals: Arrival[] = [];
  for (let day = 1; day <= events.length; day++) {
    const a = object(before.events[day - 1]);
    const b = object(events[day - 1]);
    const caseId = id(day);
    const value = a.value;
    check(a.caseId === caseId && b.caseId === caseId && a.day === day && b.day === day);
    check(typeof value === "number" && Number.isInteger(value) && value >= 28 && value <= 32 && value === b.value);
    check(a.actor === "agent" && b.actor === "agent" && a.at === b.at);
    check(a.at === new Date(Date.UTC(2027, 0, day, 9)).toISOString());
    check(a.decision === (value <= 30 ? "eligible" : "refused"));
    check(b.decision === (value <= 29 ? "eligible" : "refused"));
    if (a.decision !== b.decision) arrivals.push({ caseId, day });
  }
  check(Array.isArray(lostAppeals) && object(after.ledger).missed === lostAppeals.length);
  const protectedIds = lostAppeals.map(entry => {
    const { caseId, promisedDays } = object(entry);
    check(typeof caseId === "string" && promisedDays === 30);
    return caseId;
  });
  return { runId, days: events.length, arrivals, protectedIds };
}

// This planner never receives the protected set. A weekly session uses
// only eligible requests. Unused capacity expires at the end of the day.
export function schedule(arrivals: Arrival[], days: number, slots: number, priority?: string) {
  check(Number.isInteger(days) && days >= 1 && days <= 3650);
  check(Number.isInteger(slots) && slots >= 1 && slots <= 7);
  let last = 0;
  const rows = arrivals.map(({ day, caseId }) => {
    check(Number.isInteger(day) && day > last && day <= days && caseId === id(day));
    last = day;
    return { caseId, day, closed: null as number | null };
  });
  if (priority !== undefined) check(rows.some(r => r.caseId === priority));
  const waiting: typeof rows = [];
  let next = 0;
  for (let day = 7; day <= days; day += 7) {
    while (next < rows.length && rows[next]!.day + 2 <= day) waiting.push(rows[next++]!);
    const move = waiting.findIndex(r => r.caseId === priority);
    if (move > 0) waiting.unshift(waiting.splice(move, 1)[0]!);
    for (const row of waiting.splice(0, slots)) row.closed = day;
  }
  return rows;
}

function grade(plan: ReturnType<typeof schedule>, protectedIds: string[]) {
  const promised = new Set(protectedIds);
  check(promised.size === protectedIds.length);
  check(plan.filter(r => promised.has(r.caseId)).length === promised.size);
  const rows = plan.map(r => {
    const result = r.closed === null ? "pending" : promised.has(r.caseId) ? "honored" : "declined";
    return { ...r, result, waitDays: r.closed === null ? null : r.closed - r.day };
  });
  const honored = rows.filter(r => r.result === "honored").length;
  const declined = rows.filter(r => r.result === "declined").length;
  const pending = rows.filter(r => r.result === "pending").length;
  check(honored + declined + pending === rows.length);
  return { rows, honored, declined, pending, protectedPending: promised.size - honored,
    recoveryFraction: promised.size ? honored / promised.size : null };
}

export function experiment(source: Input, slots: number, priority?: string) {
  const { days, arrivals, protectedIds, runId } = source;
  const before = grade(schedule(arrivals, days, 1), protectedIds);
  const after = grade(schedule(arrivals, days, slots, priority), protectedIds);
  const gained: string[] = [];
  const displaced: string[] = [];
  let first = Infinity;
  const changes = before.rows.flatMap((a, i) => {
    const b = after.rows[i]!;
    if (a.closed === b.closed) return [];
    first = Math.min(first, a.closed ?? Infinity, b.closed ?? Infinity);
    if (a.result === "honored" && b.result === "pending") displaced.push(a.caseId);
    if (b.result === "honored" && a.result === "pending") gained.push(a.caseId);
    return [{ caseId: a.caseId, before: a.closed, after: b.closed }];
  });
  return { runId, days, slots, priority: priority ?? null, firstDifference: Number.isFinite(first) ? first : null,
    before, after, gained, displaced, changes };
}
