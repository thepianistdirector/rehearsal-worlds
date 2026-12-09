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

The quarter is published as one Tanduna plan with six waves and their dependencies ([roadmap on Tanduna](https://tanduna.com/projects/rehearsal-worlds/roadmap)). The canonical quest definitions (goal, acceptance criteria, allowed paths, test command, dependencies) are in [tanduna/quarter-1.json](tanduna/quarter-1.json). The first published wave (`RW-Q01`–`RW-Q05`, `RW-Q08`) stays in its own plan; quests that build on it say so.

### Wave 1 · Dec 8–21: Any agent can plug in

Any AI agent can act in the practice company through typed tools, MCP or a typed client under the same rules as a person; practice tasks with known right answers exist and are proven solvable; repeatable trouble has a framework.

- `RW-Q13` Describe every world action as a typed tool
- `RW-Q06` Let AI agents act in the world through MCP, the standard tool connection
- `RW-Q14` A small typed TypeScript client for the web API
- `RW-Q15` Practice tasks with a known right answer (task cards)
- `RW-Q16` A simple scripted agent that solves every practice task
- `RW-Q17` Connect your own agent in ten minutes: a tested quickstart
- `RW-Q07` Browser screens for the practice company: shell and role switcher
- `RW-Q09` Repeatable trouble: a fault-injection framework tied to the seed

### Wave 2 · Dec 22–Jan 4: Watch every step of a run

A person can open a browser, act as any role, scrub through a run step by step and reset or replay it, and the first kinds of trouble can be switched on.

- `RW-Q18` Help desk screen: read tickets, reply, escalate and resolve
- `RW-Q19` Warehouse and orders screens: authorize, receive and refund
- `RW-Q20` Flight-recorder timeline: scrub through every step of a run
- `RW-Q21` One-click reset and replay in the browser
- `RW-Q24` Trouble: out-of-date stock numbers
- `RW-Q25` Trouble: temporary outages
- `RW-Q26` Trouble: the same instruction arrives twice, and the defence against it
- `RW-Q27` Trouble: the customer changes their story halfway

### Wave 3 · Jan 5–18: Trouble on demand and harder returns

Trouble comes in ready-made levels and shows on the timeline, fresh companies can be generated from a seed, and partial returns, exchanges and unclear requests are practisable.

- `RW-Q22` Real-browser smoke test for the screens
- `RW-Q23` Make the screens usable by keyboard and screen reader
- `RW-Q28` Ready-made trouble levels: calm, flaky and hostile
- `RW-Q29` Show injected trouble on the timeline
- `RW-Q30` Generate fresh but valid companies from a seed
- `RW-Q31` Partial returns from orders with several items
- `RW-Q32` Exchanges and store credit
- `RW-Q33` Unclear requests: ask the customer before acting

### Wave 4 · Jan 19–Feb 1: One command rehearses any agent

A dozen practice tasks on a difficulty ladder, one command that rehearses an agent and saves a re-checkable record, and an independent verify command.

- `RW-Q34` What the agent tells the customer must match what happened
- `RW-Q35` Twelve practice tasks with a difficulty ladder
- `RW-Q36` A complete, re-checkable record of every run
- `RW-Q37` One command to rehearse any agent: rehearse run
- `RW-Q38` Check a saved run independently: rehearse verify
- `RW-Q46` An automatic guard that keeps the data invented
- `RW-Q50` A speed budget: reset under 50 ms, long replays under a second
- `RW-Q55` Trouble: instructions hidden in customer messages
- `RW-Q56` Write your own practice task: guide, template and checker

### Wave 5 · Feb 2–15: Reports and a demo anyone can try

Real AI models, MCP agents and web-service agents can be rehearsed, results read as a report or in CI, and a safe public demo with a guided tour is ready to host.

- `RW-Q39` A readable report anyone can open
- `RW-Q40` Connect a tool-calling AI model, tested with recorded responses
- `RW-Q41` Report time, tool calls and tokens in every run record
- `RW-Q42` A private copy of the company for every visitor
- `RW-Q43` Limits that keep a public demo safe and cheap
- `RW-Q44` A small, locked-down container image and hosting guide
- `RW-Q45` A one-minute guided tour of an agent getting it wrong
- `RW-Q58` Rehearse an agent that speaks MCP
- `RW-Q59` Rehearse an agent behind a web address
- `RW-Q60` Show rehearsal results in the CI tools teams already use
- `RW-Q61` Find flaky agents: run each task across many seeds

### Wave 6 · Feb 16–Mar 1: Ready for new worlds, release 0.2

The returns company is a world pack, a second company exists, benchmark seeds stay hidden, a CI check blocks worse agents, a results table shows verified runs, and 0.2 is ready to tag.

- `RW-Q47` Package the returns company as a world pack
- `RW-Q48` Check a world pack before it runs
- `RW-Q49` Preview of a CI check that blocks a worse agent update
- `RW-Q52` A second practice company: invoice approval (data and reset)
- `RW-Q53` Invoice approval: actions, rules and three practice tasks
- `RW-Q54` Keep the benchmark honest: practice seeds and hidden seeds never mix
- `RW-Q57` A first public results table built only from verified runs
- `RW-Q51` Prepare release 0.2

## How Contributor Quests Ladder Up

Every quest is small (S: up to 300 changed lines, M: up to 600), test-first and verifiable on its own, and each wave's quests add up to the outcome stated for that wave. Q1 quests live in [tanduna/quarter-1.json](tanduna/quarter-1.json); the original twelve quests (`RW-Q01`–`RW-Q12`, mirrored as GitHub [`quest` issues](https://github.com/thepianistdirector/rehearsal-worlds/issues?q=is%3Aissue+is%3Aopen+label%3Aquest)) are in [tanduna/quests.json](tanduna/quests.json). Q2–Q4 quests are written when Q1 lands, from the quarter outcomes above.

See [PROGRESS.md](PROGRESS.md) for current implementation status.
