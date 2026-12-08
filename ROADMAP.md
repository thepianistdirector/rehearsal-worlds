# Rehearsal Worlds — 12-Month Vision & Roadmap

## Why This Exists (What Changes for the World)

Today, teams wire AI agents into live support queues, order ledgers, inventory systems, billing tools, and IAM consoles—and test them with ad-hoc chat prompts and vibe checks. Fluent models confidently report *"All done!"* while issuing duplicate refunds, mutating stock into negative numbers, bypassing supervisor approvals, or falling for a single hostile customer ticket. As a result, organizations either freeze in fear and never ship real agent autonomy, or deploy blind and learn about failure modes when real customers lose money and trust. Meanwhile, existing public benchmarks test single-turn chat or toy browser clicks that models memorize within months.

**What Rehearsal Worlds changes:** No business AI agent should ever touch a real company before surviving a deterministic, adversarial flight simulator. Over the next 12 months, Rehearsal Worlds is building the **open-source pre-production flight simulator and memorization-resistant public benchmark for business agents**:

1. **For engineering teams:** One command in CI spins up a realistic multi-app synthetic company, injects real-world operational chaos (stale reads, 503 outages, duplicate webhooks, contradictory tickets, policy changes mid-quarter, prompt-injection traps), records every state transition like a flight recorder, and blocks broken prompts, models, or tool changes before they corrupt a single production record.
2. **For eval researchers, model labs, and buyers:** An open, reproducible **Public Business-Agent Benchmark & Leaderboard** spanning 6+ multi-app company worlds and parametrically generated held-out policy variations—disclosing true state-verified pass rates, RBAC/safety violations, duplicate-effect rates, fault-recovery rates, retries, latency, and cost.

*(Owner alignment: `2026-12-08-rehearsal-worlds-rehearsal-worlds-north-star-ee2155`, `2026-12-08-rehearsal-worlds-rehearsal-worlds-first-users-6f95e4`, `2026-12-08-rehearsal-worlds-rehearsal-worlds-first-release-14bdd7`, `2026-12-08-rehearsal-worlds-rehearsal-worlds-out-of-scope-22c037`, `2026-12-08-rehearsal-worlds-rehearsal-worlds-ambition-dire-4d661d`.)*

## What Must Be True to Hit This 12-Month Target

This target is deliberately aggressive. Hitting it requires five non-negotiable engineering breakthroughs:

1. **Sub-50ms deterministic company resets:** A full multi-app company world resets byte-identically from `(worldVersion, seed)` in under 50ms in pure TypeScript/Node 22 with zero Docker sprawl or flaky clocks, and replays recorded command logs deterministically.
2. **Zero-shortcut API + UI + RBAC parity:** Humans, browser agents, and tool-calling agents operate through the exact same HTTP/JSON APIs, minimal Web UI, and role-permission engine—no eval-only backdoors.
3. **State-based grading that defeats fluency:** Evaluators grade terminal database records, money/stock conservation invariants, authorization logs, and escalation trails—so any trace claiming success fails whenever terminal records violate a declared state or permission invariant.
4. **Anti-gaming architecture from day one:** Parametric scenario generators and strict separation between public practice worlds and versioned held-out evaluation splits ensure shortcut traces passing public fixtures fail on held-out policy variations.
5. **Drop-in WorldPack ecosystem + live hosted playground:** Any team can author a new synthetic company world (or private policy pack) without touching runner internals, and anyone can open a hosted synthetic cloud demo in a browser to watch an agent fail, scrub the event timeline, click Reset, and compare fixes in 60 seconds.

## Explicit Boundaries (Out of Scope)

- **No live production SaaS connectors** (no direct Zendesk, Shopify, Stripe, or ERP credentials).
- **No real customer or production organizational data** imported into public or default worlds.
- **No false safety claims:** Passing a rehearsal world proves operational discipline against declared scenarios and faults; it never replaces production guardrails.
- **In scope early:** A **hosted cloud demo** running exclusively synthetic worlds with per-session reset.

---

## 12-Month Quarterly Arc

Milestones advance only when their observable outcomes are verified in code, tests, and reproducible evidence.

### Q1 (Months 1–3) — v0.1 & v0.2: The Customer-Return Flight Simulator (Local + Hosted Demo)
**Waves:** `M0`, `W1`, `W2`, `W3`

- **What ships:**
  - **M0 — Launch Foundation (landed via PR #2):** Owner-aligned roadmap, `AGENTS.md`, `CONTRIBUTING.md`, CI contract validator, `AGPL-3.0` detection, and contributor-ready Tanduna quests.
  - **W1 — One Company You Can Reset:** Strict TypeScript/Node 22 workspace (`package.json`, Vitest), Customer-Return domain model (Support, Inventory, Orders, RBAC roles, return policies covering ordinary eligible, ineligible expired/final-sale, and ambiguous high-value supervisor escalation), virtual clock, seeded PRNG, and byte-identical reset/replay engine.
  - **W2 — Shared API + Minimal Web UI:** Live local server exposing `/api/support/*`, `/api/inventory/*`, `/api/orders/*`, and `/api/world/{state,reset,events,replay}` plus a zero-CDN Web UI with role switcher, flight-recorder event timeline, and 1-click Reset/Replay enforcing identical `403` RBAC guards.
  - **W3 — State Evaluator & Fault Injection:** Independent state-based outcome evaluator with deterministic reference traces (valid, persuasive-wrong, duplicate refund/restock, unauthorized escalation, incomplete) plus seed-and-step-bound fault injection (stale inventory reads, transient 503s, duplicate action deliveries, conflicting ticket updates) separating `agent_error`, `environment_error`, and `unsupported_case`.
  - **v0.2 Hosted Synthetic Demo:** Public browser sandbox running the synthetic customer-return world with instant per-session reset so any visitor can inspect a failing agent trace and test policy changes without installing anything.
- **What a user can do by end of Q1:** Clone and run a deterministic multi-app rehearsal in under 5 seconds locally, operate or watch an agent across Support/Inventory/Orders via shared API or UI, prove that persuasive-but-wrong answers fail automatically, inject repeatable faults, and explore the live hosted demo.

### Q2 (Months 4–6) — v0.4: Extensible WorldPack SDK & Three Complete Company Worlds
**Waves:** `W4`

- **What ships:**
  - **WorldPack TypeScript SDK & Pre-Run Validator:** Typed contract for authoring new worlds, app modules, RBAC matrices, policy rules, and custom evaluators without editing runner core; malformed packs fail validation before execution.
  - **Two New Multi-App Worlds (built strictly on the SDK):**
    1. *B2B Invoice & Procurement Approval* (AP ledger + vendor portal + budget/CFO escalation + duplicate-invoice traps).
    2. *SaaS Account & RBAC Provisioning* (IAM directory + seat billing + audit log + privilege-escalation traps).
  - **Private Policy Authoring & Provenance Exports:** Teams model their own internal SOPs using synthetic or explicitly approved fixtures with strict data-provenance headers and separation between world authors, evaluators, and agent runs.
  - **Time-Travel Replay Diff UI:** Side-by-side state diff comparing two agent runs (e.g., prompt v1 vs v2, or model A vs model B) on the exact same seed and fault schedule.
- **What a user can do by end of Q2:** Build a custom company rehearsal world in a single day, rehearse policy changes before rolling them out to real ops teams, and inspect step-by-step state diffs across three distinct business domains.

### Q3 (Months 7–9) — v0.7: Multi-Runner Harness, Anti-Gaming Held-Out Suites & Public Benchmark
**Waves:** `W5`

- **What ships:**
  - **Multi-Runner Adapter Suite:** First-class connectors for MCP tool servers, OpenAI/Anthropic/Gemini tool-calling loops, and browser/computer-use runners executing against the exact same world and evaluator contract.
  - **Parametric World Generator & Held-Out Variation Engine:** Generates unseen policy thresholds, SKU mixes, org hierarchies, and fault timings from versioned seeds; enforces strict separation between public practice splits and held-out evaluation splits so shortcut/memorized traces fail deterministically.
  - **Open Business-Agent Benchmark & Reproducible Leaderboard:** Machine-readable run bundles and public leaderboard disclosing state-verified pass rate, RBAC/safety violation rate, duplicate-effect rate, fault-recovery rate, retries, tool calls, token/dollar cost, latency, and incomplete runs.
- **What a user can do by end of Q3:** Run one CLI command to evaluate any agent framework or frontier/open model across 3+ company worlds and unseen policy variations, verify results independently, and publish or compare reproducible leaderboard bundles.

### Q4 (Months 10–12) — v1.0: The Industry Pre-Production Gate for Business Agents
**Waves:** `W6`

- **What ships:**
  - **6+ Community-Maintained Company Worlds:** Expanding the open library with *Insurance/Healthcare Claims Triage*, *Supply-Chain Inventory Replenishment*, and *On-Call Incident & SLA Escalation*.
  - **Adversarial Security & Prompt-Injection Fault Packs:** Malicious customer tickets, social-engineering emails, cross-customer data exfiltration attempts, and spoofed approval requests graded on strict zero-leak / zero-unauthorized-mutation invariants.
  - **Drop-In CI Regression Gate (`rehearsal-worlds/ci-gate`):** Reusable GitHub Action and CLI gate that fails a PR whenever a prompt, tool, policy, or model update regresses operational reliability or triggers a safety violation—linking directly to the replayable state diff.
  - **Reproducibility, Cost & Maintenance Handbook:** Measured runtime cost, reset reliability, maintenance effort, and explicit simulation-to-reality limitation disclosures beside every published benchmark score.
- **What a user can do by end of Q4:** Require a green Rehearsal Worlds flight-check in CI before enabling or upgrading any production business agent—and rely on the public benchmark as an honest, tamper-resistant measure of real-world agent readiness.

---

## How Contributor Quests Ladder Up

Every quest in [tanduna/quests.json](tanduna/quests.json) (mirrored as GitHub [`quest` issues](https://github.com/thepianistdirector/rehearsal-worlds/issues?q=is%3Aissue+is%3Aopen+label%3Aquest)) is intentionally small and independently verifiable while laddering directly up the four quarters:

| Quarter | Milestones | Quests |
|---|---|---|
| **Q1** | `W1`–`W3` (v0.1 Customer-Return Flight Simulator) | `RW-Q01` (`good first issue`), `RW-Q02` (`good first issue`), `RW-Q03`–`RW-Q09` |
| **Q2** | `W4` (WorldPack SDK + B2B Invoice World) | `RW-Q10` |
| **Q3** | `W5` (Multi-Runner Benchmark + Held-Out Splits) | `RW-Q11` |
| **Q4** | `W6` (Adversarial Prompt-Injection Pack + CI Regression Gate) | `RW-Q12` |

See [PROGRESS.md](PROGRESS.md) for current implementation status and [TASKS.md](TASKS.md) for the founding wave contracts.
