# Rehearsal Worlds — Vision & Roadmap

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

## Where This Goes

The machine-readable version of this section is [tanduna/roadmap.json](tanduna/roadmap.json), which feeds the project page on Tanduna. Keep both in sync.

- **In 12 months (December 2027):** a team rehearses any agent with one command, in CI or in a browser, across six or more synthetic company worlds with real-world trouble and prompt-injection attacks switched on, gets a report that says exactly what went wrong, and can compare agents on a public benchmark whose hidden seeds never reach the agent.
- **In 3 years:** Rehearsal Worlds is the open tool teams reach for whenever an agent will change money, stock, access or customer records: 20+ community worlds on the world-pack contract, a CI gate used by hundreds of teams, a hosted playground anyone can open, a leaderboard with hidden, regularly refreshed variations, and adapters for MCP, HTTP tool calling, provider SDKs and browser agents.
- **In 5 years:** rehearsal is a standard step before any business agent goes live. Agent frameworks, model labs and companies ship with a Rehearsal Worlds score, a community library of 50+ synthetic company worlds covers most everyday back-office work, teams model their own procedures as private world packs without sharing real data, and every published score links to a replayable record anyone can check.

---

## The Next Four Quarters

Milestones advance only when their observable outcomes are verified in code, tests and reproducible evidence.

### Q1 · Dec 2026–Feb 2027 (now) — Any agent can rehearse a customer return, and anyone can watch it happen

The customer-return company becomes a complete rehearsal. Agents plug in through typed tools and an MCP server; people see the same help desk, warehouse and orders screens with a flight-recorder timeline; trouble can be switched on by preset; harder returns arrive (partial returns, exchanges, requests that need a clarifying question). One command, `rehearse run`, rehearses an agent and writes a run record, a report and JUnit output. The quarter closes with a demo anyone can try and with release 0.2, which brings the world-pack contract and a second company.

By the end of Q1 a user can:

- rehearse any MCP or HTTP agent on a customer return with one command and nothing to install beyond Node;
- watch every step in the browser (help desk, warehouse and orders screens plus a timeline they can scrub, reset and replay);
- switch on outages, stale reads, duplicate deliveries and prompt-injection tickets by preset, reproducibly by seed;
- read every run as a verifiable run record, an HTML report and JUnit output in CI;
- try release 0.2: the world-pack contract, an invoice-approval company and a preview of the CI gate.

Already merged before the quarter: `M0` launch foundation (PR #2, #15), `W1` deterministic customer-return world with reset and replay (PR #16), `W2` HTTP/JSON API with shared RBAC guards (PR #17).

### Q2 · Mar–May 2027 (next) — Build your own company world in a day

The world-pack SDK becomes the way every world is built: teams author a company world, its roles, rules and graders without touching the core, and a validator rejects broken packs before a run. Account provisioning (with access-control traps) and procurement join customer returns and invoice approval, for four complete worlds; private policy packs let teams rehearse their own procedures with synthetic data only; a side-by-side diff shows how two runs of the same seed and trouble schedule differ; and a hosted synthetic playground with per-session reset opens to anyone.

### Q3 · Jun–Aug 2027 (later) — A public benchmark agents cannot memorise

A seeded generator produces unseen policy thresholds, product mixes, org charts and trouble timings; public practice splits and hidden evaluation splits stay strictly apart. Adapters cover MCP servers, provider tool-calling loops and browser agents against the same worlds and graders. A public leaderboard publishes pass rate, safety violations, duplicate effects, recovery, retries, cost and latency, and every score links to a verifiable run record.

### Q4 · Sep–Nov 2027 (later) — The pre-production gate for business agents

Six or more community-maintained worlds (adding claims triage, inventory replenishment and incident escalation); adversarial packs with malicious tickets, social engineering, cross-customer data leaks and spoofed approvals, graded on zero leaks and zero unauthorised changes; a reusable CI action that fails a pull request on any reliability or safety regression and links to the replay; and a handbook with measured cost, reset reliability and the honest limits of simulation beside every published score.

---

## Q1 in Six Two-Week Waves

The quarter is published as one Tanduna plan with six waves and their dependencies ([roadmap on Tanduna](https://tanduna.com/projects/rehearsal-worlds/roadmap)), re-planned on 2026-12-09 into fewer, larger quests that each change something users can see. The canonical quest definitions (goal, work, acceptance criteria, allowed paths, test commands, dependencies) are in [tanduna/quarter-1.json](tanduna/quarter-1.json). Eight quests stay open from the earlier plans and are listed under the wave they belong to; quests that build on them say so.

### Wave 1 · Dec 8–21: Any agent can plug in

Any AI agent can act in the practice company through typed tools, MCP or a typed client under the same rules as a person; a baseline agent proves every practice task solvable; CI proves every rehearsal repeatable, correct and fast.

- `RW-Q62` Every rehearsal is provably repeatable, correct and fast (L)
- `RW-Q63` One contract for every action: OpenAPI spec, typed tools and a TypeScript client (L)
- `RW-Q06` Let AI agents act in the world through MCP, the standard tool connection (M)
- `RW-Q16` A baseline agent that proves every practice task can be solved (M)
- `RW-Q17` Connect your own agent in ten minutes: a tested quickstart (S)
- `RW-Q05` Each role sees only what it is allowed to see (open from an earlier plan)
- `RW-Q08` A checker that fails confident answers when the records are wrong (open from an earlier plan)
- `RW-Q09` Switch on repeatable trouble: faults injected at exact steps by seed (open from an earlier plan)
- `RW-Q15` Practice tasks with a known right answer (task cards) (open from an earlier plan)

### Wave 2 · Dec 22–Jan 4: Watch every step of a run

A person can work a whole return in the browser as any role, scrub, reset and replay a run, and switch on stale stock, outages or a whole trouble level.

- `RW-Q64` Handle a return request in the browser as any role (L)
- `RW-Q65` Authorize, receive and refund returns in the browser, by mouse, keyboard or screen reader (L)
- `RW-Q66` Flight recorder: scrub, reset and replay any run, with injected trouble in plain view (L)
- `RW-Q67` Switch on stale stock and outages, or a whole trouble level: calm, flaky or hostile (L)
- `RW-Q26` Trouble: the same instruction arrives twice, and the defence against it (open from an earlier plan)
- `RW-Q27` Trouble: the customer changes their story halfway (open from an earlier plan)

### Wave 3 · Jan 5–18: Harder returns from fresh companies

Every seed gives a fresh, provably invented company, and agents face partial returns, exchanges, unclear requests, mismatched items, refund limits and orders still on the way.

- `RW-Q71` Fresh, valid and provably invented companies from any seed (L)
- `RW-Q31` Partial returns from orders with several items (M)
- `RW-Q32` Exchanges and store credit (M)
- `RW-Q33` Unclear requests: ask the customer before acting (M)
- `RW-Q81` Returns that don't match: wrong item, missing parts or worse condition than reported (M)
- `RW-Q82` Refund limits per role: large refunds need a supervisor's sign-off (M)
- `RW-Q85` Orders still on the way: cancel before shipping or trace a lost parcel (M)

### Wave 4 · Jan 19–Feb 1: One command rehearses any agent

A dozen-plus practice tasks on a difficulty ladder, busy days, privacy and abuse checks, and one command that rehearses an agent and one that verifies any saved run.

- `RW-Q34` What the agent tells the customer must match what happened (M)
- `RW-Q35` Twelve practice tasks with a difficulty ladder (M)
- `RW-Q68` One command to rehearse any agent, and one to verify any saved run (L)
- `RW-Q55` Trouble: instructions hidden in customer messages (M)
- `RW-Q56` Write your own practice task: guide, template and checker (S)
- `RW-Q83` A busy day: many tickets competing for the same stock (M)
- `RW-Q84` Never reveal another customer's details (M)
- `RW-Q86` Suspicious returns: repeat returners and mismatched accounts get escalated, not refunded (M)
- `RW-Q36` A complete, re-checkable record of every run (open from an earlier plan)

### Wave 5 · Feb 2–15: Real agents, reports and a demo anyone can try

OpenAI-compatible, Claude, MCP, web-service, framework-built and multi-agent setups can be rehearsed; runs are read as a report or compared step by step; a safe public demo with a guided tour is ready to host.

- `RW-Q69` A readable report: pass rates, stability across seeds, time, tool calls and tokens (L)
- `RW-Q40` Connect a tool-calling AI model, tested with recorded responses (M)
- `RW-Q75` Rehearse an agent that speaks MCP or runs behind a web address (L)
- `RW-Q70` Host the public demo safely with one command (L)
- `RW-Q45` A one-minute guided tour of an agent getting it wrong (M)
- `RW-Q77` Tested examples for agents built with popular TypeScript agent frameworks (M)
- `RW-Q78` Compare two runs step by step (M)
- `RW-Q79` Rehearse a Claude model through Anthropic's tool-use API, tested with recorded responses (M)
- `RW-Q89` Rehearse a team of agents: one agent per role (M)
- `RW-Q42` A private copy of the company for every visitor (open from an earlier plan)

### Wave 6 · Feb 16–Mar 1: Ready for new worlds, release 0.2

Companies are world packs, invoice approval works through API and screens, teams can bring their own return rules, set up rehearsals in their repo, rehearse browser agents, block worse agents in CI, and read a results table of verified runs with hidden seeds kept hidden.

- `RW-Q73` Build a new practice company as a world pack, checked before it runs (L)
- `RW-Q74` A second practice company: invoice approval (L)
- `RW-Q76` Invoice approval in the browser: clerk, approver and controller screens (M)
- `RW-Q72` A CI check that blocks an agent update that rehearses worse, with results in the CI's test view (L)
- `RW-Q54` Keep the benchmark honest: practice seeds and hidden seeds never mix (M)
- `RW-Q57` A first public results table built only from verified runs (M)
- `RW-Q80` Rehearse a browser agent through the same screens people use (M)
- `RW-Q87` Rehearse with your own return rules (M)
- `RW-Q88` Set up rehearsals in your own repository with one command (M)

## How Contributor Quests Ladder Up

Every quest is sized (S: up to 300 changed lines, M: up to 600, L: up to 1,000, with a stated reason why an L quest is one piece of work), changes something users can see, is test-first and verifiable on its own, and each wave's quests add up to the outcome stated for that wave. Q1 quests live in [tanduna/quarter-1.json](tanduna/quarter-1.json); the original twelve quests (`RW-Q01`–`RW-Q12`, mirrored as GitHub [`quest` issues](https://github.com/thepianistdirector/rehearsal-worlds/issues?q=is%3Aissue+is%3Aopen+label%3Aquest)) are in [tanduna/quests.json](tanduna/quests.json). Q2–Q4 quests are written when Q1 lands, from the quarter outcomes above.

See [PROGRESS.md](PROGRESS.md) for current implementation status.
