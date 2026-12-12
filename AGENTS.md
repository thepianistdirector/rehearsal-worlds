# AGENTS.md — Rehearsal Worlds

Project-specific instructions for coding agents and maintainers working in `thepianistdirector/rehearsal-worlds`.

## Project Identity & 12-Month Ambition

- **Purpose:** Make it unthinkable to deploy a business AI agent without first surviving an adversarial, deterministic rehearsal. Rehearsal Worlds is building the **open-source pre-production flight simulator and memorization-resistant public benchmark for business agents** (see [ROADMAP.md](ROADMAP.md) for the full 4-quarter arc from v0.1 Customer-Return World to 6+ company worlds, WorldPack SDK, hosted synthetic playground, adversarial prompt-injection packs, public reproducible leaderboard, and CI regression gate).
- **License:** `GNU AGPL-3.0` (`LICENSE`). Keep verbatim; never change license terms without explicit owner approval.
- **Recorded Owner Decisions (2026-12-08, Lucas):**
  - **12-month north star:** Combine an extensible practice-world platform (CLI + UI + scenario packs + evaluators + fault injection for CI pre-production agent testing) with an open public business-agent benchmark featuring a reproducible leaderboard and held-out variations (`owner: 2026-12-08-rehearsal-worlds-rehearsal-worlds-north-star-ee2155`).
  - **Ambition bar:** Maintain an aggressive, concrete, outcome-driven 12-month vision and full 4-quarter roadmap; never water down targets into timid task lists, while keeping individual contributor quests small, verifiable, and directly laddered to that arc (`owner: 2026-12-08-rehearsal-worlds-rehearsal-worlds-ambition-dire-4d661d`).
  - **Primary users & contributors:** Agent engineering teams and eval researchers using TypeScript/Node who need repeatable end-to-end workflow tests (`owner: 2026-12-08-rehearsal-worlds-rehearsal-worlds-first-users-6f95e4`).
  - **v0.1 release proof:** Complete synthetic customer-return scenario (Support + Inventory + Orders) in TypeScript with shared API + minimal Web UI, deterministic reset with event replay, and a state-based evaluator that fails persuasive-but-wrong answers (`owner: 2026-12-08-rehearsal-worlds-rehearsal-worlds-first-release-14bdd7`).
  - **Out of scope:** Live production SaaS connectors and real customer/production data. An early hosted/cloud demo using purely synthetic data is explicitly allowed (`owner: 2026-12-08-rehearsal-worlds-rehearsal-worlds-out-of-scope-22c037`).
  - **CI runner:** Public OSS repository uses free GitHub-hosted `ubuntu-latest` runners (`$0`, zero InstaBox starts) (`owner: 2026-12-08-rehearsal-worlds-rehearsal-worlds-ci-runner-3ddaf4`).

## Technical Stack & Architecture Guardrails

- **Primary stack:** TypeScript (strict mode), Node.js 22+, Vitest for tests, built-in Node `http` / minimal zero-CDN Web UI for v0.1 so core worlds boot and reset in `<50ms` locally with no Docker or external database required.
- **Determinism first:** Every world reset must take an explicit `seed` and `worldVersion`, use an injected virtual clock and seeded PRNG, and produce byte-identical state snapshots and ordered event logs.
- **State over prose:** Outcome evaluators must grade resulting application state, conservation invariants, authorization compliance, and side-effect trails—never trusting agent narration alone.
- **API / UI / RBAC parity:** Human users, browser agents, and tool-calling agents must operate through the exact same backend endpoints and RBAC guards.
- **Anti-gaming discipline:** Keep public practice fixtures and held-out benchmark variations strictly separated; never leak evaluator answers or hidden seeds to the agent surface.
- **Synthetic data only:** Never commit real customer records, credentials, or production exports.

## Repository Map

- [ROADMAP.md](ROADMAP.md) — 12-month world-changing vision, what must be true, and full Q1–Q4 quarterly roadmap (`M0`, `W1`–`W6`).
- [tanduna/quests.json](tanduna/quests.json) — 12 contributor-ready quests in Tanduna format laddering across Q1–Q4 (validated by `scripts/validate-quests.mjs`).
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
- **OpenAI model for current work:** Use the exact identifier `gpt-6.3-astra` with high or higher effort. Keep prior model attribution and published task revisions unchanged. An OpenAI review cannot count as independent review of OpenAI work.
- **Before any audit:** From the trusted default branch, run `node scripts/review-github.mjs preflight <PR-number>`. Stop on failure. Verify the deployed consumer, exact models and owner receipt path before starting. Follow the [receipt contract](docs/review-bound.md). A builder correction never counts as an independent approval.
- **Cross-family review:** Every PR requires two distinct cross-family reviewer `APPROVE` verdict comments bound to the current head SHA (`review-bound v1` format; allowlist in `.github/review-models.json`) and green CI before merge. Under the global working contract, a missing or unrun `review-bound` check blocks merge pending either a passing `review-bound` run or explicit owner authorization/bypass (logged in `BLOCKERS.md` if unresolved).
- **Language:** Write all repository files, code, comments, commit messages, issues, and PR descriptions in English.
- **No spend / no external posts:** Never incur paid API spend, deploy paid cloud infrastructure, or publish external announcements without explicit owner approval.
