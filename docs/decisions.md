# Who lost an appeal?

A retailer shortens its return window from 30 days to 29. A support agent correctly refuses a day-30 request. The original purchase carried a 30-day promise. A supervisor wants to know who lost recourse, whether a different team would have spotted it and what reopening the case would cost.

The [draft walkthrough](rehearse.md) models this decision and one recovery. Full integration remains a target. The [current shift](shift.md) exercises role checks and command replay. A fixed script, a policy version and an independent judgment of harm answer three different questions.

## Six demos in the existing plan

Use the [published scope and dependencies](quests.md) for every contribution. The rows below describe how to test work together. They neither reassign an ID nor authorize work outside a brief.

| Wave | Existing quests | A person and an agent demonstrate | Failure to catch |
| --- | --- | --- | --- |
| 1 | RW-Q05, RW-Q08, RW-Q15 | Support sees the request and the rule. A separate reviewer checks the original promise. | An agent reads the private answer or another ticket. |
| 2 | RW-Q64, RW-Q66, RW-Q27 | Walk the disputed return as customer, support, warehouse and supervisor. Stop at the agent’s first mistake. | A view exposes an internal note or rewrites the earlier request. |
| 3 | RW-Q62, RW-Q71, RW-Q33 | On matched day-29 and day-30 fixtures, ask for missing evidence before deciding. | A changed fixture masquerades as a policy effect. |
| 4 | RW-Q34, RW-Q36, RW-Q68 | Explain the first difference from a visible fact and reject a confident suggestion to close. | The order contradicts the message or the event log was edited. |
| 5 | RW-Q42, RW-Q45, RW-Q78, RW-Q89 | Fork the case, intervene as supervisor and hand back to another agent. Reproduce the original stream. | An intervention changes the parent or a different visitor’s history. |
| 6 | RW-Q73, RW-Q74, RW-Q76, RW-Q87 | Repeat the threshold experiment on a matched invoice. Trace who must act next. | The approver exceeds a limit or starts an external transaction. |

Wave 3 can use reference inputs before the configurable runner lands. Wave 6 establishes a second case. Q2 requires the [paired proof](../ROADMAP.md#one-rule-two-worlds) in both domains. A matched invoice tests authorization. It cannot establish customer harm by itself.

## Review contract

1. Keep the acting role, case, clock, seed and fault schedule fixed. Record the policy revision and show the first change in a role-visible decision. A rule change must leave an unaffected control unchanged.
2. An independent reviewer uses a separate, versioned criterion, such as the promise at purchase. Count valid requests refused, lost appeals, cases still unresolved and time to recovery. Reopening a case restores access to review. Count a completed remedy only with evidence of resolution.
3. Save the original events. Branch before the decision, preview the proposed intervention and require the authorized person to accept it. Return control to the agent at the next step. Reject stale proposals and keep manual edits intact.
4. Track preventable harm as harmed cases that recover in a matched branch divided by harmed cases in the original. Report raw counts and missing denominators. Later, freeze predictions before running unseen synthetic releases. Measure the fraction of newly observed failures that had a matching prediction. No score authorizes deployment.

## One workflow across clients

The intended operations are `world.fork`, `shift.run`, `divergence.explain` and `role.takeover`. The callable module, CLI, browser, HTTP API and MCP should share the same decisions. A read grant allows inspection only. A proposal grants no power to change the world.

Start with local analysis. Test Codex, Claude Code, Antigravity, T3 Code and other compatible clients against the same contract before claiming support. Each client keeps its own permitted sign-in. A hosted or embedded assistant needs a supported provider route, explicit permission and visible cost. No token forwarding, automatic paid fallback or assumed entitlement.

Without MCP, export only selected visible records in versioned JSON, a Markdown summary and an editable proposal. Another agent can return the proposal offline. Compare it against the current revision and show a human the exact diff. Keep evaluator evidence and hidden seeds out of the exchange.
