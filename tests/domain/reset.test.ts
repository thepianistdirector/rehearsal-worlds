import { describe, it, expect } from "vitest";
import { CUSTOMER_RETURN_WORLD_VERSION, createCustomerReturnWorld } from "../../src/index.js";

describe("deterministic reset and replay (W1-T2)", () => {
  it("produces byte-identical snapshots for two resets with the same seed and version", () => {
    const w1 = createCustomerReturnWorld("seed-42", CUSTOMER_RETURN_WORLD_VERSION);
    const w2 = createCustomerReturnWorld("seed-42", CUSTOMER_RETURN_WORLD_VERSION);

    expect(JSON.stringify(w1.snapshot())).toBe(JSON.stringify(w2.snapshot()));

    const afterReset = w1.reset("seed-42", CUSTOMER_RETURN_WORLD_VERSION);
    expect(JSON.stringify(afterReset)).toBe(JSON.stringify(w2.snapshot()));
  });

  it("changes deterministic run metadata when given a different seed and rejects invalid version/seed without mutating state", () => {
    const w1 = createCustomerReturnWorld("seed-A", CUSTOMER_RETURN_WORLD_VERSION);
    const w2 = createCustomerReturnWorld("seed-B", CUSTOMER_RETURN_WORLD_VERSION);

    expect(w1.snapshot().seed).toBe("seed-A");
    expect(w2.snapshot().seed).toBe("seed-B");
    expect(w1.snapshot().runId).not.toBe(w2.snapshot().runId);

    const beforeBadReset = JSON.stringify(w1.snapshot());
    expect(() => w1.reset("seed-A", "9.9.9")).toThrow(/Unsupported worldVersion/);
    expect(() => w1.reset("   ", CUSTOMER_RETURN_WORLD_VERSION)).toThrow(/non-empty seed/);
    expect(JSON.stringify(w1.snapshot())).toBe(beforeBadReset);
  });

  it("isolates reset state after mutated or failed runs and replays versioned bundles deterministically", () => {
    const world = createCustomerReturnWorld("seed-replay", CUSTOMER_RETURN_WORLD_VERSION);
    const baselineJson = JSON.stringify(world.snapshot());

    const unauthorized = world.applyCommand(
      { id: "cust-001", role: "customer", name: "Alex Mercer (Synthetic)" },
      {
        type: "support.add_note",
        ticketId: "TKT-1001",
        body: "Unauthorized internal note attempt",
        internal: true,
      },
    );
    expect(unauthorized.ok).toBe(false);
    expect(unauthorized.errorCode).toBe("FORBIDDEN");

    const authorized = world.applyCommand(
      { id: "usr-sup-1", role: "support_agent", name: "Sam Rivera (Synthetic)" },
      {
        type: "support.add_note",
        ticketId: "TKT-1001",
        body: "Verified delivery date within 30-day window.",
        internal: true,
      },
    );
    expect(authorized.ok).toBe(true);

    const mutatedJson = JSON.stringify(world.snapshot());
    const bundle = world.replayBundle();
    expect(bundle.commands).toHaveLength(2);
    expect(bundle.seed).toBe("seed-replay");
    expect(bundle.worldVersion).toBe(CUSTOMER_RETURN_WORLD_VERSION);
    expect(mutatedJson).not.toBe(baselineJson);

    // Reset must completely wipe dirty state and prior event history
    const clean = world.reset("seed-replay", CUSTOMER_RETURN_WORLD_VERSION);
    expect(JSON.stringify(clean)).toBe(baselineJson);
    expect(world.events()).toHaveLength(0);

    // Unsupported replay bundle version throws before replacing state
    expect(() =>
      world.replay({ ...bundle, worldVersion: "9.9.9" }),
    ).toThrow(/Unsupported worldVersion/);
    expect(JSON.stringify(world.snapshot())).toBe(baselineJson);

    // Replaying the bundle on a world with a different active seed still pins to bundle.seed
    const otherWorld = createCustomerReturnWorld("other-seed", CUSTOMER_RETURN_WORLD_VERSION);
    const replayed = otherWorld.replay(bundle);
    expect(JSON.stringify(replayed)).toBe(mutatedJson);
  });

  it("resets the canonical customer-return fixture in under 50ms median across 100 runs", () => {
    const world = createCustomerReturnWorld("seed-perf", CUSTOMER_RETURN_WORLD_VERSION);
    const samplesMs: number[] = [];
    for (let i = 0; i < 100; i += 1) {
      const start = performance.now();
      world.reset(`seed-perf-${i}`, CUSTOMER_RETURN_WORLD_VERSION);
      samplesMs.push(performance.now() - start);
    }
    samplesMs.sort((a, b) => a - b);
    const medianMs = samplesMs[Math.floor(samplesMs.length / 2)]!;
    expect(medianMs).toBeLessThan(50);
  });
});
