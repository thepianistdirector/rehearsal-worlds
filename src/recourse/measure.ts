import { cpus, release, type } from "node:os";
import { isDeepStrictEqual } from "node:util";
import { play, reset } from "./history.js";

// Clocks and hardware metadata belong only to the local protocol report.
export function measure(commit: string, now = () => performance.now()) {
  if (!/^[a-f0-9]{40}$/.test(commit)) throw new Error("INVALID_COMMIT");
  const setup = { version: "practice-1", seed: "winter", days: 365 } as const;
  const rows = (["returns", "invoices"] as const).flatMap(world => {
    const config = { ...setup, world };
    const reference = reset(config);
    const limit = world === "returns" ? 30 : 10000;
    const baseline = play(reference, limit);
    const pair = [baseline, play(reset(config), limit - 1)];
    if (!isDeepStrictEqual(baseline, play(reset(config), limit))) throw new Error("UNSTABLE_REPLAY");
    return pair.map((policy, index) => {
      const samplesMs: number[] = [];
      const openings = [];
      for (let i = 0; i < 20; i++) {
        const start = now();
        const opening = reset(config);
        const elapsed = now() - start;
        if (!Number.isFinite(elapsed) || elapsed < 0) throw new Error("INVALID_CLOCK");
        samplesMs.push(elapsed);
        openings.push(opening);
      }
      if (openings.some(x => !isDeepStrictEqual(x, reference))) throw new Error("UNSTABLE_RESET");
      const sorted = [...samplesMs].sort((a, b) => a - b);
      const medianMs = (sorted[9]! + sorted[10]!) / 2;
      return { world, repeat: index + 1, replayPolicyHash: policy.policyHash, samplesMs, medianMs };
    });
  });
  return { commit, cpu: cpus()[0]?.model, os: type() + " " + release(), node: process.version,
    ...setup, scope: "policy-independent request reset only, two repeat batches per world", tolerance: 1, rows };
}
