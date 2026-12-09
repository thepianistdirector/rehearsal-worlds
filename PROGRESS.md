# Progress — Rehearsal Worlds

Factual log of repository state, merged work, and ready-to-pick contributor quests.

## Current Snapshot (2026-12-08)

- **Milestone:** `M0` Launch Foundation (`PR #2`, `PR #15`) merged; `W1` (`PR #16`) merged; `W2` shared HTTP/JSON API (`PR #17`) merged.
- **Owner alignment:** Completed 2026-12-08 alignment with Lucas; recorded north star, first users, v0.1 proof target, out-of-scope boundary (with early hosted synthetic demo allowed), `ubuntu-latest` public-OSS CI exception, and aggressive 12-month ambition directive in `owner-model`.
- **License status:** `LICENSE` is verbatim `GNU AGPL-3.0`, detected by GitHub API as `AGPL-3.0`.
- **Implementation status:** `W1` domain runtime and Vitest suite (`src/domain/`, `src/scenarios/customer-return/`, `tests/domain/`) merged with deterministic `<50ms` resets and command replay. `W2` HTTP/JSON API (`src/server/http.ts`, `src/cli.ts`, `tests/api/`) routes every live call and every replayed command through one command parser and the same RBAC guards. Reset/replay are harness-only (`x-harness-token`). The minimal Web UI (`RW-Q07`), state evaluator (`RW-Q08`) and fault injection (`RW-Q09`) are open quests.

## Merged Milestones / PRs

- Founding commits (`c59fdd2`..`efd4adf`): Vision document, concept art, initial wave/task contracts, and `rehearsal-worlds-validation` skill.
- **PR #2** (`3587f58`, merged 2026-12-08): Launch foundation — `ROADMAP.md`, `AGENTS.md`, `README.md`, `CONTRIBUTING.md`, `PROGRESS.md`, `BLOCKERS.md`, `tanduna/quests.json`, `scripts/validate-quests.mjs`, `.github/review-models.json`, and GitHub Actions CI (`ubuntu-latest`).
- **PR #15** (`ab132a2`, merged 2026-12-08): Ambitious 12-month Q1–Q4 vision & roadmap and 12 laddered Tanduna quests synced with GitHub issues #3–#14.
- **PR #16** (`ad421f4`, merged 2026-12-08): `W1` TypeScript workspace, customer-return domain model with RBAC and policy guards, deterministic seeded reset and versioned replay.
- **PR #17** (`040f8cc`, merged 2026-12-08): `W2` HTTP/JSON API for Support, Inventory and Orders with one shared command parser, harness-only reset/replay, and validated replay bundles.
- **PR #18** (`6908bcc`) and **PR #19** (`d747ed2`), merged 2026-12-08: re-scoped `RW-Q01`–`RW-Q06` onto the W1/W2 foundation; recorded the Tanduna publication state.
- **Tanduna wave 1 published** (2026-12-08): `RW-Q01`, `RW-Q02`, `RW-Q03`, `RW-Q04`, `RW-Q05` and `RW-Q08` are claimable on [Tanduna](https://tanduna.com/projects/rehearsal-worlds) (publication `tpub_f119bff0…`, base `d747ed2`).

- **Quarter 1 plan** (2026-12-08): 52 quests in six two-week waves (8/8/8/9/11/8) are defined in [tanduna/quarter-1.json](tanduna/quarter-1.json) and published on [Tanduna](https://tanduna.com/projects/rehearsal-worlds/roadmap) (2026-12-09, publication `tpub_0eb52197…`, self-reviewed PASSED with advisory findings only). The 5-year, 3-year, 12-month and quarterly roadmap now lives in [tanduna/roadmap.json](tanduna/roadmap.json), mirrored in prose in [ROADMAP.md](ROADMAP.md). Project images are in [docs/assets/tanduna/](docs/assets/tanduna/IMAGES.md).

## Ready for Contributors Now

- Wave 1 (`RW-Q01`–`RW-Q05`, `RW-Q08`) and the 52-quest quarter plan are published on [Tanduna](https://tanduna.com/projects/rehearsal-worlds/roadmap); quests in later waves open for claiming once their prerequisites are done.
- See [tanduna/quests.json](tanduna/quests.json) for 12 scoped quests (`RW-Q01` through `RW-Q12`, spanning Q1–Q4) and matching GitHub [`quest` issues](https://github.com/thepianistdirector/rehearsal-worlds/issues?q=is%3Aissue+is%3Aopen+label%3Aquest).
- Best starting points (`good first issue`, zero prerequisites, executable on `main` today):
  - `RW-Q01` (#3): Add golden snapshot drift test for the customer-return world.
  - `RW-Q02` (#4): Table-driven return-policy edge-case matrix tests.
- Quests `RW-Q01`–`RW-Q06` were re-scoped on 2026-12-08 so none duplicates work already merged (`W1`, PR #16) and `W2` API, PR #17. Every quest now builds on that foundation: golden snapshots, policy matrix, replay fuzzing, OpenAPI contract, role-scoped reads, MCP adapter, then UI, evaluator and fault injection.

## Open Blockers

See [BLOCKERS.md](BLOCKERS.md).
