import { RehearsalWorld } from "../../src/domain/world.js";

export const goldenPath = "tests/golden/customer-return.seed-golden-1.json";

export function goldenRun() {
  const world = new RehearsalWorld("golden-1", "0.1.0");
  const snapshot = world.snapshot();
  const support = snapshot.actors.find(a => a.id === "usr-sup-1")!;
  world.applyCommand(support, {
    type: "support.escalate_ticket", ticketId: "TKT-1003", reason: "Scuff on high-value dock",
  });
  return { snapshot, replayBundle: world.replayBundle(), finalState: world.snapshot(), events: world.events() };
}
