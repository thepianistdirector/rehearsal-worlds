# Progress — Rehearsal Worlds

Factual log of repository state, merged work, and ready-to-pick contributor quests.

## Current Snapshot (2026-12-08)

- **Milestone:** `M0 — Contributor-Ready Launch Foundation` merged (`PR #2`); upgrading launch docs and quest catalog to the full 12-month Q1–Q4 ambition roadmap (`AMBITION.md` directive) while `W1` (`T2`: TypeScript scaffold + Customer-Return World + deterministic reset/replay) is built and verified on `t3-lab`.
- **Owner alignment:** Completed 2026-12-08 interview + `AMBITION.md` directive with Lucas; recorded north star, first users, v0.1 proof target, out-of-scope boundary (with early hosted synthetic demo allowed), `ubuntu-latest` public-OSS CI exception, and aggressive 12-month ambition directive in `owner-model`.
- **License status:** `LICENSE` is verbatim `GNU AGPL-3.0`, detected by GitHub API as `AGPL-3.0`.
- **Implementation status:** No TypeScript runtime code merged to `main` yet; `T2` (`W1` domain model + deterministic reset/replay) is queued next immediately after the ambition roadmap PR.

## Merged Milestones / PRs

- Founding commits (`c59fdd2`..`efd4adf`): Vision document, concept art, initial wave/task contracts, and `rehearsal-worlds-validation` skill.
- **PR #2** (`3587f58`, merged 2026-12-08): Launch foundation — `ROADMAP.md`, `AGENTS.md`, `README.md`, `CONTRIBUTING.md`, `PROGRESS.md`, `BLOCKERS.md`, `tanduna/quests.json`, `scripts/validate-quests.mjs`, `.github/review-models.json`, and GitHub Actions CI (`ubuntu-latest`).

## Ready for Contributors Now

- See [tanduna/quests.json](tanduna/quests.json) for 12 scoped quests (`RW-Q01` through `RW-Q12`, spanning Q1–Q4) and matching GitHub [`quest` issues](https://github.com/thepianistdirector/rehearsal-worlds/issues?q=is%3Aissue+is%3Aopen+label%3Aquest).
- Best starting points (`good first issue`, zero prerequisites, executable on `main` today):
  - `RW-Q01` (#3): Bootstrap TypeScript and Vitest workspace with smoke test.
  - `RW-Q02` (#4): Author synthetic customer-return policy matrix and edge-case fixture JSON.

## Open Blockers

See [BLOCKERS.md](BLOCKERS.md).
