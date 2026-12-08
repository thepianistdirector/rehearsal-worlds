# Progress — Rehearsal Worlds

Factual log of repository state, merged work, and ready-to-pick contributor quests.

## Current Snapshot (2026-12-08)

- **Milestone:** `M0` Launch Foundation (`PR #2`, `PR #15`) merged; `W1` (`T2`: TypeScript workspace scaffold, Customer-Return World domain model, RBAC transitions, and deterministic reset/replay engine) implemented in this branch.
- **Owner alignment:** Completed 2026-12-08 alignment with Lucas; recorded north star, first users, v0.1 proof target, out-of-scope boundary (with early hosted synthetic demo allowed), `ubuntu-latest` public-OSS CI exception, and aggressive 12-month ambition directive in `owner-model`.
- **License status:** `LICENSE` is verbatim `GNU AGPL-3.0`, detected by GitHub API as `AGPL-3.0`.
- **Implementation status:** `W1` domain runtime and Vitest suite (`src/domain/`, `src/scenarios/customer-return/`, `tests/domain/`) implemented with deterministic `<50ms` resets and command replay; `W2` (`T3` HTTP/JSON API + `T4` minimal Web UI) and `W3` (`T5` state evaluator + `T6` fault injection) follow next.

## Merged Milestones / PRs

- Founding commits (`c59fdd2`..`efd4adf`): Vision document, concept art, initial wave/task contracts, and `rehearsal-worlds-validation` skill.
- **PR #2** (`3587f58`, merged 2026-12-08): Launch foundation — `ROADMAP.md`, `AGENTS.md`, `README.md`, `CONTRIBUTING.md`, `PROGRESS.md`, `BLOCKERS.md`, `tanduna/quests.json`, `scripts/validate-quests.mjs`, `.github/review-models.json`, and GitHub Actions CI (`ubuntu-latest`).
- **PR #15** (`ab132a2`, merged 2026-12-08): Ambitious 12-month Q1–Q4 vision & roadmap and 12 laddered Tanduna quests synced with GitHub issues #3–#14.

## Ready for Contributors Now

- See [tanduna/quests.json](tanduna/quests.json) for 12 scoped quests (`RW-Q01` through `RW-Q12`, spanning Q1–Q4) and matching GitHub [`quest` issues](https://github.com/thepianistdirector/rehearsal-worlds/issues?q=is%3Aissue+is%3Aopen+label%3Aquest).
- Best starting points (`good first issue`, zero prerequisites, executable on `main` today):
  - `RW-Q01` (#3): Bootstrap TypeScript and Vitest workspace with smoke test.
  - `RW-Q02` (#4): Author synthetic customer-return policy matrix and edge-case fixture JSON.

## Open Blockers

See [BLOCKERS.md](BLOCKERS.md).
