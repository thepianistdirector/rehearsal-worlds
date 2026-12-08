# Rehearsal Worlds

**Building the open-source flight simulator and memorization-resistant public benchmark for business AI agents.** Before an AI agent touches a real support queue, order ledger, inventory system, or approval workflow, Rehearsal Worlds is designed to let engineering teams and eval researchers test it inside deterministic, resettable multi-app synthetic companies—with shared APIs, minimal Web UI, controlled operational chaos, flight-recorder replay, and state-based grading where any trace claiming success fails if terminal records violate declared state or permission invariants.

![Rehearsal Worlds: aspirational concept, not a screenshot of the current build](assets/vision-concept.png)

## Why It Matters

Teams today either freeze and never ship autonomous workflows, or deploy agents verified only by vibe checks—discovering duplicate refunds, permission bypasses, and corrupted records in production. Over 12 months, Rehearsal Worlds replaces hope with an auditable engineering gate: sub-50ms deterministic TypeScript company worlds, 6+ multi-app business domains, adversarial fault and prompt-injection packs, a live hosted synthetic playground, and a reproducible public benchmark with held-out policy variations that resist memorization. Read the full 4-quarter arc in [ROADMAP.md](ROADMAP.md).

## Current Status

- **Stage:** `M0` Launch Foundation and `W1` TypeScript Customer-Return World & deterministic reset/replay engine landed; `W2` shared HTTP/JSON API landed. Next, open to contributors: the minimal Web UI (`RW-Q07`), the state-based evaluator (`RW-Q08`) and fault injection (`RW-Q09`).
- **What is live in the repo today:** Full 12-month vision and quarterly [roadmap](ROADMAP.md), [AGENTS.md](AGENTS.md), TypeScript/Vitest workspace (`src/domain/`, `src/scenarios/customer-return/`, `tests/domain/`), 12 contributor-ready quests ([tanduna/quests.json](tanduna/quests.json)) mirrored as GitHub [`quest` issues](https://github.com/thepianistdirector/rehearsal-worlds/issues?q=is%3Aissue+is%3Aopen+label%3Aquest), contract validator (`scripts/validate-quests.mjs`), domain validation skill ([rehearsal-worlds-validation](.agents/skills/rehearsal-worlds-validation/SKILL.md)), and GitHub Actions CI.
- **What v0.1 proves first (Q1):** A complete synthetic customer-return world across Support, Inventory, and Orders in TypeScript—shared HTTP/JSON API + minimal Web UI, deterministic seeded reset and event replay, state-based evaluator catching persuasive-but-wrong answers, and controlled fault injection.
- **Live tracker:** See [PROGRESS.md](PROGRESS.md) and [Roadmap Tracking Issue #1](https://github.com/thepianistdirector/rehearsal-worlds/issues/1).

## How to Run

Requires **Node.js 22+**. Zero external SaaS accounts, live customer data, or paid API keys required.

```bash
git clone https://github.com/thepianistdirector/rehearsal-worlds.git
cd rehearsal-worlds

# Validate launch contracts and the 12-quest catalog
node scripts/validate-quests.mjs

# Install dependencies, typecheck, and run deterministic domain tests
npm ci
npm run typecheck
npm test

# Serve the customer-return world over HTTP/JSON (default http://127.0.0.1:3000)
npm run build
npm start -- --seed demo-seed --port 3000
```

### HTTP/JSON API (W2)

Every mutating call carries `x-actor-id` (one of the synthetic roster ids, e.g. `usr-sup-1`, `usr-wh-1`, `usr-mgr-1`, `cust-001`) and goes through the same RBAC guards as the in-process `RehearsalWorld.applyCommand`.

| Method & path | Purpose |
| --- | --- |
| `GET /api/health`, `GET /api/world/state` | World identity and full synthetic snapshot |
| `GET /api/world/events` | Ordered event log plus a versioned `replayBundle` |
| `POST /api/world/reset` `{seed, worldVersion}` | Harness only (`x-harness-token`). Deterministic reset (both fields required) |
| `POST /api/world/replay` `<replayBundle>` | Harness only (`x-harness-token`). Rebuild state from a bundle; malformed bundles are rejected with 400 before any state changes |
| `GET /api/support/tickets`, `POST /api/support/tickets/:id/{notes,escalate,supervisor-decision,resolve}` | Support module |
| `GET /api/orders`, `POST /api/orders/:id/{authorize-return,deny-return,refund}` | Orders module |
| `GET /api/inventory`, `POST /api/inventory/receive-return` | Inventory module |

Reset and replay rewrite the whole run, so they take the harness token (set `REHEARSAL_HARNESS_TOKEN`, or use the one `npm start` prints) instead of an actor id: an agent under test must not be able to erase its own failures. Keep the token out of the agent's context.

Status codes: `401` missing/unknown actor or harness token, `403` RBAC, `404` unknown entity or route, `409` duplicate or invalid state, `422` policy rejection, `400` validation.

## How to Contribute

Contribute via **[Tanduna](https://tanduna.com/projects/rehearsal-worlds)** or directly with a **GitHub Pull Request**:

1. **Pick a scoped quest:** Browse [tanduna/quests.json](tanduna/quests.json), [open `quest` issues on GitHub](https://github.com/thepianistdirector/rehearsal-worlds/issues?q=is%3Aissue+is%3Aopen+label%3Aquest), or [Rehearsal Worlds on Tanduna](https://tanduna.com/projects/rehearsal-worlds). Start immediately with [`good first issue`](https://github.com/thepianistdirector/rehearsal-worlds/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22) quests (`RW-Q01`, `RW-Q02`), which require zero prerequisites on `main`.
2. **Read the guardrails:** Review [CONTRIBUTING.md](CONTRIBUTING.md), [AGENTS.md](AGENTS.md), and [.agents/skills/rehearsal-worlds-validation/SKILL.md](.agents/skills/rehearsal-worlds-validation/SKILL.md).
3. **Build test-first in a focused branch:** Keep PRs tight and scoped to the quest's `scope_paths`. Write a failing test or check first, implement the smallest change that turns it green, and run the quest's `test_command`.
4. **Open a PR with reproducible evidence:** Include before/after output and map every acceptance criterion honestly.

## Explicit Boundaries

- Passing a synthetic rehearsal world does **not** guarantee production safety.
- No live production SaaS connectors or real customer data imports.
- Held-out benchmark variations remain strictly separated from public practice worlds.

## Related Open Work

- [BrowserGym](https://github.com/ServiceNow/BrowserGym)
- [OSWorld](https://osworld-v1.xlang.ai/)

## License

Published under [GNU AGPL-3.0](LICENSE). See [assets/README.md](assets/README.md) for concept image provenance.
