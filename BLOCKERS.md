# Blockers — Rehearsal Worlds

Decisions or external actions that only the repository owner (Lucas) or external platform readiness can unblock. Entries are ordered newest first and removed once resolved.

## 2026-12-08 — Publish project and quests to tanduna.com via `tanduna.*` MCP tools
Task/PR: M0 Launch Readiness / Tracking Issue #1   Branch: `main`
Blocked on: the `tanduna.*` MCP tools are now available, but tanduna.com fails every call. At 14:21–14:22Z, `tanduna.projects.search` timed out once, then returned Cloudflare `Error 1102: Worker exceeded resource limits` (HTTP 503) twice. Cloudflare marks this as not retryable: only the site owner can fix it.
Options: (a) Fix the Tanduna Worker, then publish the project, roadmap and the 12 quests from `tanduna/quests.json` / (b) Until then, keep quests canonical in `tanduna/quests.json`, mirrored as GitHub `quest` issues #3–#14.   Recommendation: (b) now, (a) as soon as tanduna.com answers.
Evidence: `tanduna/quests.json` is CI-validated, and GitHub issues #3–#14 are synced to it.
