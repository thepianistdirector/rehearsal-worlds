# Contribute a reproducible decision

1. Open the [quest guide](docs/quests.md). Read the current Tanduna brief, claim, file boundaries, model policy, size and checks. Confirm prerequisites on the latest main and check [open PRs](https://github.com/thepianistdirector/rehearsal-worlds/pulls). Historical issues can overlap multiple live quests.
2. Claim through [Tanduna](https://tanduna.com/projects/rehearsal-worlds/quests) before submitting a quest. Use the branch or quest line specified there and the linked claimant account. For direct GitHub work, coordinate on the issue first. Never represent unclaimed work as a Gauntlet submission.
3. Read [AGENTS.md](AGENTS.md) and the [validation guide](.agents/skills/rehearsal-worlds-validation/SKILL.md). Start one branch per outcome from clean main. Capture a failing test, implement within scope and review the complete diff.
4. On Linux with Node 22+, run the commands below plus every check in the brief. Save setup, seed, version, event order, expected and observed results. Include an incorrect and an incomplete case where applicable.
5. Open a focused draft PR with the issue reference, model disclosure, before and after evidence, unrun checks and any required **Size justification**. Recheck CI and independent review on every new head. Require green CI, a passing `review-bound` check and two independent `review-bound v1` approvals on the exact head SHA. The two reviewer families must differ from each other and from the author’s family. For OpenAI-authored work, require Opus 5.5 and Gemini 4 Neon. Leave missing checks pending. Verify merged behavior before recording completion.

```sh
npm ci
node scripts/validate-quests.mjs
npm run typecheck
npm test
npm run build
```

## Quality Bar

- **Deterministic by default:** No wall-clock `Date.now()` or unseeded `Math.random()` inside world simulation or reset logic.
- **State over narration:** Evaluators verify application records, permissions, and side effects — never trusting agent claims alone.
- **Shared API & UI truth:** Unauthorized actions must fail identically in both API and UI paths.
- **Zero real customer data:** All fixtures, tickets, orders, and users must be 100% synthetic.

## Contribution Boundaries & Licensing

- Keep credentials, API keys, and private/production data out of commits, tests, and PR descriptions.
- Only contribute material you have the right to publish under [GNU AGPL-3.0](LICENSE).
- Accepted, verified contributions determine what lands in `main`; review rigor applies equally to human and agent-assisted PRs.
