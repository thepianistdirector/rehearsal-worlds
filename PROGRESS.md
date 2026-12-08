# Progress — Rehearsal Worlds

Factual log of repository state, merged work, and ready-to-pick contributor quests.

## Current Snapshot (2026-12-08)

- **Milestone:** `M0 — Contributor-Ready Launch Foundation` (in progress via PR #2).
- **Owner alignment:** Completed 2026-12-08 interview with Lucas; recorded north star (CI practice-world platform + open public benchmark), first users (TypeScript/Node agent engineering & eval researchers), v0.1 proof target (customer-return scenario across Support, Inventory, Orders with shared API + minimal UI, deterministic reset/replay, and state-based evaluator), and out-of-scope boundary (no live production SaaS or real customer data; early hosted demo allowed).
- **License status:** `LICENSE` is verbatim `GNU AGPL-3.0`, detected by GitHub API as `AGPL-3.0`.
- **Implementation status:** No TypeScript runtime code merged to `main` yet; `W1` (`T2`: TypeScript scaffold + customer-return domain model & deterministic reset) is queued next immediately after `M0`.

## Merged Milestones / PRs

- Founding commits (`c59fdd2`..`efd4adf`): Vision document, concept art, initial wave/task contracts, and `rehearsal-worlds-validation` skill.
- *(PRs will be listed here as they merge.)*

## Ready for Contributors Now

- See [tanduna/quests.json](tanduna/quests.json) for 11 scoped quests (`RW-Q01` through `RW-Q11`) and matching GitHub `quest` issues.
- Best starting points (`good first issue`, zero prerequisites, executable on `main` today):
  - `RW-Q01`: Bootstrap TypeScript and Vitest workspace with smoke test.
  - `RW-Q02`: Author synthetic customer-return policy matrix and edge-case fixture JSON.

## Open Blockers

See [BLOCKERS.md](BLOCKERS.md).
