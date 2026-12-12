import { createHash } from "node:crypto";
import { it, expect } from "vitest";
import { experiment, schedule, example, fromLedger } from "../../src/capacity/queue.js";
import { run } from "../../src/capacity/command.js";

it("detects displacement even when total recoveries stay flat", () => {
  const source = example();
  const parent = structuredClone(source);
  const pair = experiment(source, 1, "R-0007");
  expect(pair.firstDifference).toBe(14);
  expect(pair.before.honored).toBe(2);
  expect(pair.after.honored).toBe(2);
  expect(pair.displaced).toEqual(["R-0003"]);
  expect(pair.gained).toEqual(["R-0007"]);
  expect(pair.before.rows[0]).toEqual(pair.after.rows[0]);
  expect(pair.after.rows[0]).toMatchObject({ caseId: "R-0002", closed: 7 });
  expect(source).toEqual(parent);
  expect(JSON.stringify(experiment(example(), 1, "R-0007"))).toBe(JSON.stringify(pair));
  expect(run(["--slots", "1", "--prioritize", "R-0007", "--fail-on-displacement"]).code).toBe(2);
});

it("keeps future and immature requests out of the room and accounts for every case", () => {
  const pair = experiment(example(), 2);
  expect(pair.firstDifference).toBe(7);
  expect(pair.after).toMatchObject({ honored: 3, protectedPending: 0, pending: 1, declined: 0 });
  expect(pair.after.rows.at(-1)).toMatchObject({ caseId: "R-0014", closed: null });
  expect(pair.after.honored + pair.after.declined + pair.after.pending).toBe(4);
  expect(pair.gained).toEqual(["R-0007"]);
  expect(pair.displaced).toEqual([]);
  expect(run(["--slots", "2", "--fail-on-displacement"]).code).toBe(0);
  expect(experiment(example(), 1).firstDifference).toBeNull();
  expect(experiment(example(), 1, "R-0014").firstDifference).toBeNull();
});

it("lets the planner use only arrival order and a supervisor instruction", () => {
  const source = example();
  const other = { ...source, protectedIds: ["R-0002", "R-0007"] };
  const timetable = (s: typeof source) => experiment(s, 1).after.rows.map(r => [r.caseId, r.closed]);
  expect(timetable(other)).toEqual(timetable(source));
  expect(experiment(other, 1).after.declined).toBe(1);
  expect(experiment({ ...source, protectedIds: [] }, 1).after.recoveryFraction).toBeNull();
  expect(JSON.stringify(schedule(source.arrivals, 14, 2))).not.toMatch(/protected|honored|promise|declined/);
});

it("rejects unsupported instructions, changed identity and ambiguous inputs", () => {
  expect(() => experiment(example(), 2, "R-9999")).toThrow();
  expect(() => experiment(example(), 0)).toThrow();
  expect(() => run(["--slots", "2", "--slots", "3"])).toThrow();
  expect(() => run(["--prioritize"])).toThrow();
  expect(() => fromLedger({ schema: "ledger.v1", world: "invoices" })).toThrow();
  const source = example();
  expect(() => experiment({ ...source, protectedIds: ["R-0001"] }, 1)).toThrow();
  expect(() => schedule([...source.arrivals, source.arrivals[0]!], 14, 1)).toThrow();
});

it("takes only changed refusals from a matched ledger with an intact timeline", () => {
  const ledger = () => {
    const events = [29, 30, 31].map((value, i) => ({
      day: i + 1, caseId: "R-000" + (i + 1), value, actor: "agent",
      at: new Date(Date.UTC(2027, 0, i + 1, 9)).toISOString(),
    }));
    const policy = (limit: number) => ({ limit, runId: "a".repeat(64),
      events: events.map(e => ({ ...e, decision: e.value > limit ? "refused" : "eligible" })) });
    return { schema: "ledger.v1", world: "returns", before: policy(30), after: {
      ...policy(29), ledger: { missed: 1 }, lostAppeals: [{ caseId: "R-0002", promisedDays: 30 }],
    } };
  };
  expect(fromLedger(ledger()).arrivals).toEqual([{ day: 2, caseId: "R-0002" }]);
  const input = ledger();
  input.before.events[1]!.at = input.after.events[1]!.at = input.after.events[0]!.at;
  expect(() => fromLedger(input)).toThrow();
});

it("retains the source run identity for the 14-day spring projection", () => {
  const runId = createHash("sha256").update(JSON.stringify(["returns", "practice-1", "spring", 14])).digest("hex");
  expect(example().runId).toBe(runId);
});
