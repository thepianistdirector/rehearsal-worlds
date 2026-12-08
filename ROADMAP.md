# Rehearsal Worlds Roadmap

Rehearsal Worlds is an open-source practice environment where AI agents can execute, fail, replay, and be scored on realistic multi-app business workflows before touching a real company.

## 12-Month North Star

Build two tightly coupled layers on one open core (`owner: 2026-12-08-rehearsal-worlds-rehearsal-worlds-north-star-ee2155`):

1. **Extensible practice-world platform:** CLI, minimal shared UI, scenario packs, state-based outcome evaluators, and controlled fault injection so engineering teams can test business agents in CI before production.
2. **Open public business-agent benchmark:** Reproducible evaluations across agent frameworks and model versions, backed by a transparent leaderboard and held-out scenario variations that resist benchmark memorization.

## First Users and Contributors

Optimized first for **agent engineering teams and eval researchers working in TypeScript/Node** who need repeatable, end-to-end workflow tests without external SaaS accounts or real customer records (`owner: 2026-12-08-rehearsal-worlds-rehearsal-worlds-first-users-6f95e4`).

## First Release (v0.1) Proof Target

v0.1 ships the complete **customer-return scenario** across three synthetic application modules (**Support**, **Inventory**, **Orders**) in TypeScript (`owner: 2026-12-08-rehearsal-worlds-rehearsal-worlds-first-release-14bdd7`):

- Shared HTTP/JSON API and minimal Web UI operating on the exact same backend state and role-based permissions.
- Deterministic seeded reset and ordered event replay so any run can be inspected and reproduced with zero cross-run contamination.
- Independent state-based outcome evaluator that fails persuasive-but-wrong agent answers, duplicate effects, incomplete workflows, and unauthorized actions.

## Explicit Out of Scope (Current Stage)

- Live connectors to production SaaS tools (Zendesk, Shopify, Stripe, ERPs, etc.).
- Importing real customer or production organizational data (`owner: 2026-12-08-rehearsal-worlds-rehearsal-worlds-out-of-scope-22c037`).
- Claiming that passing a synthetic world proves production safety.

*Note:* An early **hosted cloud demo** running purely synthetic worlds is explicitly in scope once v0.1 runs reliably locally (`owner: 2026-12-08-rehearsal-worlds-rehearsal-worlds-out-of-scope-22c037`).

---

## Milestones

Milestones advance only when their observable outcomes are verified in code and tests.

### M0 — Contributor-Ready Launch Foundation
**Observable outcomes:**
- Repository has an owner-aligned roadmap, `AGENTS.md`, `CONTRIBUTING.md`, `PROGRESS.md`, `BLOCKERS.md`, and `AGPL-3.0` license detection.
- 11 scoped Tanduna quests live in `tanduna/quests.json` and matching GitHub issues, validated in CI by `node scripts/validate-quests.mjs`.

### W1 — One Company You Can Reset (v0.1 Foundation)
**Observable outcomes:**
- Synthetic customer-return domain model defines Support tickets, Inventory items, Orders, RBAC roles, and return policies covering three canonical cases: ordinary eligible return, ineligible return, and ambiguous policy escalation.
- Two resets with the same world version and seed produce byte-identical initial state snapshots and clean event logs without external services.

### W2 — A Working Rehearsal Environment (v0.1 Runtime)
**Observable outcomes:**
- Support, Inventory, and Orders expose shared HTTP/JSON APIs and a minimal Web UI using identical RBAC enforcement (`403` on unauthorized actions in both paths).
- Any run can be reset in one click or API call, its consequential events replayed in order to reconstruct state, and failed runs leave zero residual state.

### W3 — Score the Work, Not the Performance (v0.1 Evaluator & Faults)
**Observable outcomes:**
- State-based outcome evaluator scores terminal records, authorization compliance, duplicate effects, and workflow completeness; persuasive-but-wrong agent claims fail deterministically.
- Controlled fault injector introduces reproducible stale reads, transient module timeouts, duplicate deliveries, and conflicting updates, separating `agent_error`, `environment_error`, and `unsupported_case`.

### W4 — Teams Can Author Their Own Worlds & Hosted Demo
**Observable outcomes:**
- Documented scenario and app-module kit lets a contributor add a second business world without modifying the core runner; malformed modules fail validation before execution.
- Optional read-safe hosted cloud demo exposes the synthetic customer-return sandbox with per-session reset.

### W5 — Public Benchmark, Multi-Runner Harness & Held-Out Variations
**Observable outcomes:**
- At least two independent agent runners execute against the same scenario/evaluator contract, disclosing budgets, retries, tool access, and incomplete runs.
- Public training scenarios and held-out policy variations remain strictly separated; shortcut/memorized traces fail varied scenarios, feeding a reproducible leaderboard format.

### W6 — Continuous Workflow Regression Laboratory
**Observable outcomes:**
- CI action/CLI workflow catches known workflow regressions before deployment and traces failures to scenario version, seed, fault profile, and state diff.
- Published maintenance, runtime-cost, and simulation-to-reality limitation guidance lets an independent operator reproduce published benchmark runs.

See [tanduna/quests.json](tanduna/quests.json) for contributor-ready quests and [TASKS.md](TASKS.md) for the original detailed wave contracts.
