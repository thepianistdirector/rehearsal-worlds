# Blockers — Rehearsal Worlds

Decisions or external actions that only the repository owner (Lucas) or external platform readiness can unblock. Entries are ordered newest first and removed once resolved.

## 2026-12-11 — Publication and review

- RW-Q26 needs a reviewed resolution of the [duplicate-delivery conflict](docs/quests.md). Keep the current one-effect invariant.
- The published contributor model list remains provisional. Verify eligibility before claiming. GitHub drafts do not establish a Tanduna claim or model eligibility.
- The repository workflow runs validation. Require green CI, a passing `review-bound` check and two current-head approvals from distinct families independent of the author under [AGENTS.md](AGENTS.md). OpenAI-authored drafts require Opus 5.5 and Gemini 4 Neon.

## Historical record · 2026-12-08 — Confirm the contributor model policy and the later Tanduna waves
Task/PR: M0 Launch Readiness / Tracking Issue #1   Branch: `main`
Done: wave 1 (`RW-Q01`, `RW-Q02`, `RW-Q03`, `RW-Q04`, `RW-Q05`, `RW-Q08`) is published on tanduna.com/projects/rehearsal-worlds. The plan passed Tanduna's textual review with advisory findings only and was approved under the owner's publish delegation: proposal `prp_5c32f2541f1f41b8c447fb6d48c3d31e`, option `yes`, publication `tpub_f119bff076c8dc0e737ec025f75bba76`. The tasks are pinned to repository connection `repo_5be9b801…` at base `d747ed2`.
Blocked on: (1) the contributor model policy on the published tasks is provisional: `claude-opus-5-5` at high recommended, `gpt-6.2-astra` at high as fallback, `gemini-4-neon` at high also allowed; (2) `RW-Q10`–`RW-Q12` (Q2–Q4 work) are not published yet; the quarter was re-planned on 2026-12-09 (publication `tpub_250b3cf5…`), which superseded `RW-Q01`–`RW-Q04` and 46 other unclaimed quests; (3) the 12 superseded draft tasks from the first attempt (`tsk_509d352f…` to `tsk_2de363e2…`) and the 3 interim drafts of `RW-Q31`, `RW-Q54` and `RW-Q55` remain unpublished in Tanduna, which has no delete tool.
Options: (a) Lucas confirms or changes the model policy (a change means new task versions and another review), approves a later-wave proposal once its dependencies land, and decides whether the superseded drafts should be archived from the web app / (b) Keep the policy as is and leave the drafts untouched.   Recommendation: (a) for the model policy; (b) for the drafts until Tanduna offers archiving.
Evidence: `tanduna.task_plans.list_published` lists `tpub_f119bff0…` as `PUBLISHED`. GitHub `quest` issues #3–#14 still mirror `tanduna/quests.json`.
