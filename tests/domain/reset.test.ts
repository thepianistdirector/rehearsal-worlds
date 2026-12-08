import { describe, it, expect } from "vitest";
import { createCustomerReturnWorld } from "../../src/index.js";

describe("deterministic reset and replay (W1-T2)", () => {
  it("produces byte-identical snapshots for two resets with the same seed", () => {
    const w1 = createCustomerReturnWorld("seed-42");
    const w2 = createCustomerReturnWorld("seed-42");

    expect(JSON.stringify(w1.snapshot())).toBe(JSON.stringify(w2.snapshot()));

    const afterReset = w1.reset("seed-42");
    expect(JSON.stringify(afterReset)).toBe(JSON.stringify(w2.snapshot()));
  });

  it("changes deterministic run metadata when given a different seed", () => {
    const w1 = createCustomerReturnWorld("seed-A");
    const w2 = createCustomerReturnWorld("seed-B");

    expect(w1.snapshot().seed).toBe("seed-A");
    expect(w2.snapshot().seed).toBe("seed-B");
    expect(w1.snapshot().runId).not.toBe(w2.snapshot().runId);
  });

  it("isolates reset state after mutated or failed runs and replays events deterministically", () => {
    const world = createCustomerReturnWorld("seed-replay");
    const baselineJson = JSON.stringify(world.snapshot());

    // Simulate a failed unauthorized attempt followed by a valid transition
    const unauthorized = world.applyCommand(
      { id: "usr-cust-1", role: "customer", name: "Alex Mercer (Synthetic)" },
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
    const recordedCommands = world.commandLog();
    expect(recordedCommands).toHaveLength(2);
    expect(mutatedJson).not.toBe(baselineJson);

    // Reset must completely wipe dirty state and prior event history
    const clean = world.reset("seed-replay");
    expect(JSON.stringify(clean)).toBe(baselineJson);
    expect(world.events()).toHaveLength(0);

    // Replaying the exact recorded commands must reproduce the exact mutated snapshot
    const replayed = world.replay(recordedCommands);
    expect(JSON.stringify(replayed)).toBe(mutatedJson);
  });
});
