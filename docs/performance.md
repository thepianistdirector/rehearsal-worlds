# Reproduce the customer-return checks

Use a Linux checkout with Node 22+ and `npm ci`. These thresholds are local regression budgets. They do not predict production throughput.

| Check | Input | Failure condition at default tolerance |
| --- | --- | --- |
| Reset | 20 explicit resets of world 0.1.0, seed `reset-budget` | Median of the middle pair is at least 50 ms |
| Replay | 1,000 generated internal notes on `replay-budget` | Replay takes at least 1,000 ms or loses a note |

Run `npm test -- tests/perf`. The timer covers the call and returned snapshot. Building the bundle and checking results are outside the timer. Host load, hardware, Node version and garbage collection can affect these observations. Timing never drives world decisions.

For a slow machine, `RW_PERF_TOLERANCE=2 npm test -- tests/perf` doubles both limits in this suite only. Use the default factor of 1 for comparisons. Record the factor and machine alongside any results. The older 100-reset test has its own fixed threshold.

## Review drift

Run `npm test -- tests/domain` to compare the opening snapshot and escalation bundle against the committed fixture, check the policy boundaries and replay 200 seeded sequences. Failures report a seed and a command list reduced until no single deletion preserves the same invariant failure. The double-effect control mutates a copy only.

If a versioned change intentionally alters the golden fixture, inspect the failing fields first. Run `npm run golden:update` from the repository root, inspect `git diff -- tests/golden`, and rerun the suite. Normal test runs never rewrite the fixture. Keep old-version evidence when adding a new world version.
