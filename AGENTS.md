# AGENTS.md — Rehearsal Worlds

Project-specific instructions for coding agents and maintainers working in `thepianistdirector/rehearsal-worlds`.

## Project Identity & Direction

- **Mission:** Open-source practice worlds where AI agents can execute, fail, replay, and be scored on realistic multi-app business workflows before touching a real business.
- **License:** `GNU AGPL-3.0` (`LICENSE`). Keep verbatim; never change license terms without explicit owner approval.
- **Recorded Owner Decisions (2026-12-08, Lucas):**
  - **12-month north star:** Combine an extensible practice-world platform (CLI + UI + scenario packs + evaluators + fault injection for CI pre-production agent testing) with an open public business-agent benchmark featuring a reproducible leaderboard and held-out variations (`owner: 2026-12-08-rehearsal-worlds-rehearsal-worlds-north-star-ee2155`).
  - **Primary users & contributors:** Agent engineering teams and eval researchers using TypeScript/Node who need repeatable end-to-end workflow tests (`owner: 2026-12-08-rehearsal-worlds-rehearsal-worlds-first-users-6f95e4`).
  - **v0.1 release proof:** Complete synthetic customer-return scenario (Support + Inventory + Orders) in TypeScript with shared API + minimal Web UI, deterministic reset with event replay, and a state-based evaluator that fails persuasive-but-wrong answers (`owner: 2026-12-08-rehearsal-worlds-rehearsal-worlds-first-release-14bdd7`).
  - **Out of scope:** Live production SaaS connectors and real customer/production data. An early hosted/cloud demo using purely synthetic data is explicitly allowed (`owner: 2026-12-08-rehearsal-worlds-rehearsal-worlds-out-of-scope-22c037`).

## Technical Stack & Architecture Guardrails

- **Primary stack:** TypeScript (strict mode), Node.js 22+, Vitest for tests, built-in Node `http` / minimal zero-bloat web UI for v0.1 so contributors can run everything locally with no Docker or external database required.
- **Determinism first:** Every world reset must take an explicit `seed` and `worldVersion`, use an injected virtual clock and seeded PRNG, and produce deterministic state snapshots and ordered event logs.
- **State over prose:** Outcome evaluators must grade resulting application state, authorization compliance, and side-effect invariants — never agent self-reports or wording alone.
- **API / UI parity:** Human users and agents must operate through the same backend endpoints and RBAC guards.
- **Synthetic data only:** Never commit real customer records, credentials, or production exports.

## Repository Map

- [ROADMAP.md](ROADMAP.md) — North star, v0.1 proof target, and observable milestones (`M0`, `W1`–`W6`).
- [tanduna/quests.json](tanduna/quests.json) — Contributor-ready quests in Tanduna format (validated by `scripts/validate-quests.mjs`).
- [PROGRESS.md](PROGRESS.md) — Factual status of what is built, merged, and ready to pick up.
- [BLOCKERS.md](BLOCKERS.md) — Decisions or actions that only the repository owner can unblock.
- [CONTRIBUTING.md](CONTRIBUTING.md) — Contribution workflow for humans and coding agents via Tanduna or GitHub PRs.
- [.agents/skills/rehearsal-worlds-validation/SKILL.md](.agents/skills/rehearsal-worlds-validation/SKILL.md) — Domain validation invariants for Rehearsal Worlds tasks.
- [TASKS.md](TASKS.md), [project-plan.json](project-plan.json), [task-contracts.json](task-contracts.json) — Founding planning contracts (retained for provenance).

## Verification & Workflow Rules

- **Test-first vertical slices:** Keep each PR focused, small (<600 changed lines where practical), and proven with a failing test before the fix/feature.
- **Checks:**
  - Always run `node scripts/validate-quests.mjs` when modifying docs or quests.
  - Once `package.json` is present, run `npm run typecheck && npm test` in CI (`ubuntu-latest`, `owner: 2026-12-08-rehearsal-worlds-rehearsal-worlds-ci-runner-3ddaf4`) or a dedicated Linux build box (never run heavy builds/test suites on the owner's local Mac).
- **Cross-family review:** Every PR requires two distinct cross-family reviewer `APPROVE` verdict comments bound to the current head SHA (`review-bound v1` format; allowlist in `.github/review-models.json`) and green CI before merge. Under the global working contract, a missing or unrun `review-bound` check blocks merge pending either a passing `review-bound` run or explicit owner authorization/bypass (logged in `BLOCKERS.md` if unresolved).
- **Language:** Write all repository files, code, comments, commit messages, issues, and PR descriptions in English.
- **No spend / no external posts:** Never incur paid API spend, deploy paid cloud infrastructure, or publish external announcements without explicit owner approval.
