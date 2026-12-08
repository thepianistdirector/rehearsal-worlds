# Blockers — Rehearsal Worlds

Decisions or external actions that only the repository owner (Lucas) or external platform readiness can unblock. Entries are ordered newest first and removed once resolved.

## 2026-12-08 — Publish the 12 Tanduna tasks (needs owner action in the Tanduna web app)
Task/PR: M0 Launch Readiness / Tracking Issue #1   Branch: `main`
Done via `tanduna.*` MCP (after tanduna.com recovered ~14:55Z): the project page at tanduna.com/projects/rehearsal-worlds carries the description, roadmap story sections and repository links, and all 12 quests (`RW-Q01`–`RW-Q12`) exist as tasks with acceptance criteria, scope paths, required commands, base `6908bcc`, deliverable, verification steps, acceptance workflow and the `rehearsal-worlds-validation` skill.
Blocked on: the 12 tasks are saved as unpublished drafts with completeness `INCOMPLETE`, for reasons only the owner can resolve: (1) `repository`: no Tanduna repository connection exists (`tanduna.repositories.candidates`: "No repository choice is available. Open /app/projects/new to authorize GitHub"); (2) `models.allowed` / `models.recommended` / `modelRequirement`: which models and efforts contributors may use is an owner policy choice; (3) publication itself goes through Tanduna's web review and approval flow.
Options: (a) Lucas authorizes GitHub for this repository in Tanduna, picks the contributor model policy, and approves publication in the web flow / (b) Until then, contributors use the GitHub `quest` issues #3–#14, which mirror `tanduna/quests.json` exactly.   Recommendation: (a), with (b) in the meantime.
Evidence: Tanduna task ids `tsk_509d352f…` (RW-Q01) to `tsk_2de363e2…` (RW-Q12); `tanduna.tasks.list` totals: 12 open, 12 unpublished.
