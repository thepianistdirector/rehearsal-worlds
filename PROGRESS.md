# Progress — Rehearsal Worlds

Factual log of repository state, merged work, and ready-to-pick contributor quests.

## Public audit · December 11, 2026

At `85ab63c6`, the TypeScript customer-return world and HTTP API are merged. All 18 baseline tests passed in a Linux checkout. The browser UI, complete shift grading and fault injection remain open. [Replay the dock handoff](docs/shift.md).

[Tanduna](https://tanduna.com/projects/rehearsal-worlds) listed 50 active quests, zero claimed or completed, and 50 cancelled or replaced. The six [demo windows](docs/quests.md) combine 42 re-planned quests with eight carried forward across 11 active wave records. The older 52-quest story describes the previous publication. Of 11 available claim buttons, nine had no documented prerequisites. Cross-publication references add 21 requirements across 14 briefs. Read both sets before starting. No open GitHub PR appeared at the audit baseline.

## Draft work · December 12, 2026

Check these pull requests before claiming overlapping work. Each targets the same main baseline. Submission does not change the published quest status.

| Review | What to inspect |
| --- | --- |
| [#28 · RW-Q08](https://github.com/thepianistdirector/rehearsal-worlds/pull/28) | Compare a premature close with a supervisor refusal at step 2. |
| [#29 · RW-Q05](https://github.com/thepianistdirector/rehearsal-worlds/pull/29) | Check the customer view and require an operator token for history. |
| [#30 · RW-Q15](https://github.com/thepianistdirector/rehearsal-worlds/pull/30) | Replay three public briefs with separate state checks. |
| [#31 · RW-Q62](https://github.com/thepianistdirector/rehearsal-worlds/pull/31) | Inspect fixture drift, policy boundaries and conservation across seeded attempts. |
| [#32 · History](https://github.com/thepianistdirector/rehearsal-worlds/pull/32) | Replay matched thresholds, check the original promise and take over one decision. |
| [#33 · Exchange](https://github.com/thepianistdirector/rehearsal-worlds/pull/33) | Correct local advice through a scoped browser view or an offline proposal. |
| [#34 · Report](https://github.com/thepianistdirector/rehearsal-worlds/pull/34) | Trace a lost appeal to its recovery in a private report. |
| [#35 · Capacity](https://github.com/thepianistdirector/rehearsal-worlds/pull/35) | Find the displaced request behind identical recovery counts. |

[Run the four experiments together](docs/rehearse.md). They explore the product direction outside any claim. The published pack, policy loader, full-world adapters and review requirements remain open.

## Merged Milestones / PRs

- Founding commits (`c59fdd2`..`efd4adf`): Vision document, concept art, initial wave/task contracts, and `rehearsal-worlds-validation` skill.
- **PR #2** (`3587f58`, merged 2026-12-08): Launch foundation — `ROADMAP.md`, `AGENTS.md`, `README.md`, `CONTRIBUTING.md`, `PROGRESS.md`, `BLOCKERS.md`, `tanduna/quests.json`, `scripts/validate-quests.mjs`, `.github/review-models.json`, and GitHub Actions CI (`ubuntu-latest`).
- **PR #15** (`ab132a2`, merged 2026-12-08): Ambitious 12-month Q1–Q4 vision & roadmap and 12 laddered Tanduna quests synced with GitHub issues #3–#14.
- **PR #16** (`ad421f4`, merged 2026-12-08): `W1` TypeScript workspace, customer-return domain model with RBAC and policy guards, deterministic seeded reset and versioned replay.
- **PR #17** (`040f8cc`, merged 2026-12-08): `W2` HTTP/JSON API for Support, Inventory and Orders with one shared command parser, harness-only reset/replay, and validated replay bundles.
- **PR #18** (`6908bcc`) and **PR #19** (`d747ed2`), merged 2026-12-08: re-scoped `RW-Q01`–`RW-Q06` onto the W1/W2 foundation; recorded the Tanduna publication state.
- **Tanduna wave 1 published** (2026-12-08): `RW-Q01`, `RW-Q02`, `RW-Q03`, `RW-Q04`, `RW-Q05` and `RW-Q08` were initially listed on [Tanduna](https://tanduna.com/projects/rehearsal-worlds) (publication `tpub_f119bff0…`, base `d747ed2`).

- **Quarter 1 plan** (2026-12-08): 52 quests in six two-week waves (8/8/8/9/11/8) are defined in [tanduna/quarter-1.json](tanduna/quarter-1.json) and published on [Tanduna](https://tanduna.com/projects/rehearsal-worlds#roadmap-waves) (2026-12-09, publication `tpub_0eb52197…`, self-reviewed PASSED with advisory findings only). The 5-year, 3-year, 12-month and quarterly roadmap now lives in [tanduna/roadmap.json](tanduna/roadmap.json), mirrored in prose in [ROADMAP.md](ROADMAP.md). Project images are in [docs/assets/tanduna/](docs/assets/tanduna/IMAGES.md).
- **Quarter 1 re-plan** (2026-12-09): a quality review merged small chores into larger, user-visible quests. The new plan (publication `tpub_250b3cf5…`, proposal `prp_35106dec…`, self-reviewed PASSED, 3 advisory findings) has 42 quests in six waves: 14 merged quests, 14 republished unchanged because their dependencies moved, and 14 new ones. 50 unclaimed earlier quests were superseded with a "Moved to" record (36 merged or dropped, 14 republished); `RW-Q05`, `RW-Q08` and `RW-Q09` were rewritten in place. 50 quests are open in total. Details and the superseded map: [tanduna/quarter-1.json](tanduna/quarter-1.json).

## Using the history

The original [catalog](tanduna/quests.json), issues #3–14 and founding [contracts](TASKS.md) are historical. Issues #3–5 feed RW-Q62 and #6 feeds RW-Q63. The original interface, pack, benchmark and safety tickets span several newer briefs. Use the task ID in the [quest guide](docs/quests.md) to distinguish reissued quests with the same short code. See [open decisions](BLOCKERS.md).
