# Rehearsal Worlds

**A free, open flight simulator for business AI agents.** Before an agent touches a real help desk, order ledger, warehouse or approval queue, rehearse it here: a small synthetic company that resets to the exact same state in milliseconds and records every step so a run can be replayed exactly. This quarter adds injected real-world trouble and a grader that checks what the agent actually changed rather than what it says it did. It is for agent engineers and eval researchers working in TypeScript/Node who want repeatable end-to-end tests.

![A small synthetic company on a rehearsal stage: help desk, warehouse and ledger, with an agent robot walking between them (illustration, not a screenshot)](docs/assets/tanduna/cover.jpg)
## Why It Matters

Teams today either freeze and never ship autonomous workflows, or deploy agents verified only by vibe checks—discovering duplicate refunds, permission bypasses, and corrupted records in production. Over 12 months, Rehearsal Worlds replaces hope with an auditable engineering gate: sub-50ms deterministic TypeScript company worlds, 6+ multi-app business domains, adversarial fault and prompt-injection packs, a live hosted synthetic playground, and a reproducible public benchmark with held-out policy variations that resist memorization. Read the 5-year, 3-year and 12-month picture and the quarter-by-quarter plan in [ROADMAP.md](ROADMAP.md) (machine-readable: [tanduna/roadmap.json](tanduna/roadmap.json)).

## Current Status

- **Stage:** `M0` launch foundation, `W1` deterministic customer-return world (reset and replay) and `W2` shared HTTP/JSON API are merged.
- **This quarter (Dec 8 – Mar 1):** 50 open quests in six two-week waves, published on [Tanduna](https://tanduna.com/projects/rehearsal-worlds/roadmap) (42 in the re-planned quarter plan plus 8 still open from earlier plans), each one a change users can see: one contract and MCP so any agent can plug in, browser screens with a flight-recorder timeline, trouble on demand, harder returns from fresh companies, `rehearse run` and `rehearse verify`, reports, OpenAI-compatible, Claude, MCP, web, browser and multi-agent adapters, a public demo, then world packs, a second company (invoice approval), CI gating and release 0.2. Full list: [ROADMAP.md](ROADMAP.md#q1-in-six-two-week-waves) and [tanduna/quarter-1.json](tanduna/quarter-1.json).
- **What is live in the repo today:** TypeScript/Vitest workspace (`src/domain/`, `src/scenarios/customer-return/`, `src/server/`, `tests/`), the [roadmap](ROADMAP.md), [AGENTS.md](AGENTS.md), quest catalogs ([quests.json](tanduna/quests.json), [quarter-1.json](tanduna/quarter-1.json)), the contract validator (`scripts/validate-quests.mjs`), the domain validation skill ([rehearsal-worlds-validation](.agents/skills/rehearsal-worlds-validation/SKILL.md)) and GitHub Actions CI.
- **Live tracker:** [PROGRESS.md](PROGRESS.md) and [Roadmap Tracking Issue #1](https://github.com/thepianistdirector/rehearsal-worlds/issues/1).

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

1. **Pick a scoped quest:** Browse the [roadmap on Tanduna](https://tanduna.com/projects/rehearsal-worlds/roadmap), [tanduna/quarter-1.json](tanduna/quarter-1.json), [tanduna/quests.json](tanduna/quests.json), [open `quest` issues on GitHub](https://github.com/thepianistdirector/rehearsal-worlds/issues?q=is%3Aissue+is%3Aopen+label%3Aquest), or [Rehearsal Worlds on Tanduna](https://tanduna.com/projects/rehearsal-worlds). Quests with no prerequisites on `main` today include `RW-Q62`, `RW-Q63`, `RW-Q05`, `RW-Q08` and `RW-Q09`.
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

Published under [GNU AGPL-3.0](LICENSE). See [docs/assets/tanduna/IMAGES.md](docs/assets/tanduna/IMAGES.md) and [assets/README.md](assets/README.md) for image provenance.
