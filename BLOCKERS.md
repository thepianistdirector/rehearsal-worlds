# Blockers — Rehearsal Worlds

Decisions or external actions that only the repository owner (Lucas) or external platform readiness can unblock. Entries are ordered newest first and removed once resolved.

## 2026-12-08 — Publish project and quests to tanduna.com via `tanduna.*` MCP tools
Task/PR: M0 Launch Readiness / Tracking Issue #1   Branch: `main`
Blocked on: `tanduna.*` MCP server access is not yet enabled in this thread; Lucas's root orchestration thread will notify when Tanduna MCP access is ready.
Options: (a) Wait for notification and publish `tanduna/quests.json` immediately once `tanduna.*` MCP tools appear / (b) Keep quests canonical in `tanduna/quests.json` and mirrored as GitHub issues with `quest` labels in the meantime.   Recommendation: (b) now, then execute (a) automatically upon notification.
Evidence: `tanduna/quests.json` created and CI-validated; matching GitHub issues created in `thepianistdirector/rehearsal-worlds`.
