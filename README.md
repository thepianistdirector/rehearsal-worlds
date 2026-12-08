# Rehearsal Worlds

Rehearsal Worlds is an open-source practice environment and reproducible benchmark where AI agents execute, fail, replay, and are scored on realistic multi-app business workflows before touching a real company. Built in TypeScript/Node for agent engineering teams and eval researchers, it combines deterministic resettable synthetic company worlds (starting with Support, Inventory, and Orders for customer returns), shared API and minimal Web UI surfaces, state-based outcome evaluators, and controlled fault injection.

![Rehearsal Worlds: aspirational concept, not a screenshot of the current build](assets/vision-concept.png)

## Current Status

- **Stage:** `M0` — Contributor-ready launch foundation (in progress via PR #2; no TypeScript runtime code merged to `main` yet).
- **What is in the repo today:** Owner-aligned [roadmap](ROADMAP.md), agent guidelines ([AGENTS.md](AGENTS.md)), 11 contributor-ready quests ([tanduna/quests.json](tanduna/quests.json)), quest/repo validation script (`scripts/validate-quests.mjs`), domain validation skill ([rehearsal-worlds-validation](.agents/skills/rehearsal-worlds-validation/SKILL.md)), and GitHub Actions CI.
- **What v0.1 proves next:** A runnable TypeScript customer-return world across Support, Inventory, and Orders with shared API + minimal UI, deterministic seeded reset and event replay, and a state evaluator that fails persuasive-but-wrong agent answers.
- **Track live progress:** See [PROGRESS.md](PROGRESS.md) and [Roadmap Tracking Issue #1](https://github.com/thepianistdirector/rehearsal-worlds/issues/1).

## How to Run

Requires **Node.js 22+**.

```bash
git clone https://github.com/thepianistdirector/rehearsal-worlds.git
cd rehearsal-worlds

# Validate quest catalog and repository launch contracts
node scripts/validate-quests.mjs
```

Once the v0.1 TypeScript workspace lands (`W1`/`W2`), the local workflow will run directly via:

```bash
npm install
npm run typecheck
npm test
```

No external SaaS accounts, live customer data, or cloud API keys are required to run or test locally.

## How to Contribute

You can contribute through **[Tanduna](https://tanduna.com/projects/rehearsal-worlds)** or directly via a **GitHub Pull Request**:

1. **Pick a scoped quest:** Browse [tanduna/quests.json](tanduna/quests.json), [open `quest` issues on GitHub](https://github.com/thepianistdirector/rehearsal-worlds/issues?q=is%3Aissue+is%3Aopen+label%3Aquest), or [Rehearsal Worlds on Tanduna](https://tanduna.com/projects/rehearsal-worlds). Start with issues labeled `good first issue` if you are new to the repo.
2. **Read the project guardrails:** Check [CONTRIBUTING.md](CONTRIBUTING.md), [AGENTS.md](AGENTS.md), and [.agents/skills/rehearsal-worlds-validation/SKILL.md](.agents/skills/rehearsal-worlds-validation/SKILL.md).
3. **Build test-first in a focused branch:** Keep PRs small and scoped to the quest's `scope_paths`. Write a failing test or check first, implement the minimal change, and run the quest's `test_command`.
4. **Open a PR with reproducible evidence:** Include before/after command output and map your results to every acceptance criterion.

## What We Do Not Promise

- Passing a synthetic rehearsal world does **not** guarantee production safety.
- No live production SaaS connectors or real customer data imports.
- Held-out benchmark variations are kept separate from public examples to prevent leaderboard gaming.

## Related Open Work

- [BrowserGym](https://github.com/ServiceNow/BrowserGym)
- [OSWorld](https://osworld-v1.xlang.ai/)

## License

Published under [GNU AGPL-3.0](LICENSE). See [assets/README.md](assets/README.md) for concept image provenance.
