# Contributing to Rehearsal Worlds

Thank you for helping build Rehearsal Worlds. Whether you contribute directly as a human developer or with a coding agent via **[Tanduna](https://tanduna.com/projects/rehearsal-worlds)** or **GitHub**, every accepted contribution goes through the same evidence-based PR review.

## Quick Start

1. **Pick a quest or issue**
   - Browse the current quests on the [Tanduna roadmap](https://tanduna.com/projects/rehearsal-worlds/roadmap) or in [tanduna/quarter-1.json](tanduna/quarter-1.json). [tanduna/quests.json](tanduna/quests.json) and the GitHub `quest` issues are the original catalog, kept for history; several of those quests were superseded.
   - New to the codebase? Start with a quest that has no prerequisites on `main`, such as `RW-Q62`, `RW-Q63`, `RW-Q05`, `RW-Q08` or `RW-Q09`.
   - Comment on the issue (or claim the quest on Tanduna) before starting overlapping work.
2. **Read the guidelines**
   - [AGENTS.md](AGENTS.md) for architecture guardrails, stack choices, and owner decisions.
   - [.agents/skills/rehearsal-worlds-validation/SKILL.md](.agents/skills/rehearsal-worlds-validation/SKILL.md) for domain invariants (determinism, state-based scoring, fault-injection discipline, and held-out separation).
3. **Branch and build test-first**
   - Branch from `main` in a clean fork or worktree.
   - Stay inside the quest's `scope_paths` and aim for focused PRs (<600 changed lines).
   - Write a failing test or validation check first, then implement the smallest change that turns it green.
4. **Verify locally and in CI**
   - Run `node scripts/validate-quests.mjs` for documentation or quest updates.
   - Once TypeScript packages are present, run `npm run typecheck && npm test` (and any quest-specific `test_command`).
   - Never claim an unrun check passed; report exact command output honestly.
5. **Open a Pull Request**
   - Reference the quest ID or GitHub issue (`Closes #<n>`).
   - Summarize the problem, solution, before/after test output, and criterion-by-criterion verification.
   - If you used an AI coding agent, disclose the model honestly and verify every line of the diff yourself.

## Quality Bar

- **Deterministic by default:** No wall-clock `Date.now()` or unseeded `Math.random()` inside world simulation or reset logic.
- **State over narration:** Evaluators verify application records, permissions, and side effects — never trusting agent claims alone.
- **Shared API & UI truth:** Unauthorized actions must fail identically in both API and UI paths.
- **Zero real customer data:** All fixtures, tickets, orders, and users must be 100% synthetic.

## Contribution Boundaries & Licensing

- Keep credentials, API keys, and private/production data out of commits, tests, and PR descriptions.
- Only contribute material you have the right to publish under [GNU AGPL-3.0](LICENSE).
- Accepted, verified contributions determine what lands in `main`; review rigor applies equally to human and agent-assisted PRs.
