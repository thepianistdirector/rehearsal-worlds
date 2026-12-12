# Check review evidence

## Before spending a review

From a trusted checkout of `main`, use Node 22 or later and run `node scripts/review-github.mjs preflight <PR-number>` before scheduling a review. A nonzero exit blocks the audit. This command only reads GitHub. It compares the local scripts, workflow and map to the default branch, checks the exact author and planned reviewers, and verifies that the active workflow has recorded a status for this head from the current default revision. Three recorded rounds stop new audits.

Run with existing owner access through the local GitHub environment. The preflight reads the authenticated user, verifies push permission and requires an unlocked PR with an original owner plan. It checks the workflow, metadata notification, scripts and archive byte for byte against main. The completed trusted writer must report a successful decision, missing approvals or a valid pending grouped review. The preflight compares the live evidence with that decision. Stop if any check fails. Repeat after a description, head or target change. A successful preflight grants no approval.

The consumer runs on the default branch after CI, on owner discussion comment creation, edits and deletion, and after changes to main. A PR edit sends a notification with no permissions or checkout. The trusted reader resolves the head from GitHub, reads the live main branch and computes the merge base. It rechecks the revision and owner records before success. A shared head across open PRs blocks success. Its job records the decision. **Check the separate `review-bound` commit status** and the ordinary CI job. A successful recording job can report a blocked decision. A workflow in a draft cannot activate itself. Keep integration pending until the trusted consumer is running and all required checks pass.

Treat owner records as append-only. The status description includes the PR number, record count and SHA-256 of the observed sequence. On each check the reader verifies every recorded prefix against the current list, including records seen during a failed decision. It also checks the original notification for a missing, edited or deleted marked comment. Removing an objection cannot restore an earlier approval. A recorded removal blocks that PR and head on subsequent triggers. Unavailable history blocks verification. Prior statuses can veto a decision but cannot supply approvals.

## Bind the author and description

The description must already identify the actual builder on two separate lines. For an Astra author working at high effort, the exact declaration is

```text
Built-by: gpt-6.3-astra
Built-by-effort: high
```

Do not relabel historical work to make it eligible. A generic Codex label, conflicting declarations and missing effort all block verification. Use only the exact current IDs `gpt-6.3-astra`, `claude-opus-5-5` and `gemini-4-neon` at `high` or `xhigh`. Compute `pr_body_sha256` from the trimmed UTF-8 description. Keep internal whitespace and line endings intact. Use full lowercase digests. The live tip of main is `target_sha`. The common ancestor may differ.

## Ordinary owner receipts

Only the repository owner's GitHub account may attest to records. The owner verifies the original evidence privately before recording it. The reader checks identity, digests, consistency and ancestry. It cannot authenticate the contents of a private report from a digest alone. Keep reports, credentials and session links private. PR descriptions and native review summaries supply no verdict.

Use one original, unedited PR discussion comment per record. Its first line must be exactly `<!-- review-bound v1 -->`. The remaining text must be one JSON object, without Markdown fences. Each object carries the following fields.

| Field | Required value |
| --- | --- |
| `repository`, `pr`, `authorId` | Exact owner/repository string, numeric PR number and numeric PR author account ID |
| `head`, `base` | Full lowercase commit IDs for the reviewed revision and its actual merge base with main |
| `target_sha`, `pr_body_sha256` | Target and description binding for this revision |
| `author` | Original author identity with exact `model` and `effort` fields |
| `kind` | One record type below |

Use the trusted [model map](../.github/review-models.json) and explicit `high` or `xhigh` effort. A medium alias cannot qualify. Keep historical `gpt-6.2-astra` attribution intact. It cannot qualify as a current `gpt-6.3-astra` review. Evidence fields are full lowercase SHA-256 digests of the original artifacts. Never use a digest prefix or an invented value.

1. Before review, record one `author` entry with `mode` set to `standard` or `grouped` and a `reviewers` array of two exact model and effort objects. Author and reviewers must represent three different families. OpenAI work requires `claude-opus-5-5` and `gemini-4-neon`. Wait for the receipt workflow, then run preflight.
2. A `review` record carries `reviewer`, `verdict` and `evidence`. Two distinct current `APPROVE` records must match the plan. Conflicting, incomplete and stale records cannot satisfy the gate. Keep earlier outcomes attached to their actual revisions.
3. For a grouped plan, wait for `Grouped review pending` before the first round and after each of the first two rounds. The status remains `failure`. A verified plan, ordered evidence so far, valid ancestry and current CI permit preflight for the next round only. The third round closes preflight. For a grouped correction, preserve three owner-attested `round` comments on the actual reviewed heads. Include numeric `round` from 1 through 3, `evidence`, a `findings` array of identifiers, and two objects with `model`, `effort` and `verdict`. The `technical` object records Opus with `APPROVE`, `CHANGES` or `NEEDS_EVIDENCE`. The `supplementary` object records Astra with `CLEAR` or `FINDINGS`. An unverified result blocks the correction. Include findings for any outstanding issue.
4. On the corrected head, record `BUILDER_FIXED` with ordered numeric comment IDs in `roundIds`, the complete union of `findings`, a concrete `correction` summary and `before` and `after` objects. Each has the same `command`, its own `head`, `result` and distinct `evidence`. The failure must be `FAIL` at round three and the restored result `PASS` on the corrected descendant. The reader checks all three revisions against GitHub. This route preserves the earlier outcomes and cannot replace either independent approval.

## Historical owner receipts

This separate path implements the [Build Commons contract](https://github.com/thepianistdirector/build-commons/blob/83ac4e327a241276479d77bacda5b25272d54f85/.github/review-bound.md) for the six exact entries in the [trusted archive](../.github/grouped-reviews.json). Only the owner’s original Astra work in this repository can qualify. The policy PR is excluded. An empty archive, any other candidate, or missing evidence leaves the exception closed. No new quota exception can be inferred from a failed review.

After privately verifying the original reports, use the same marker on its own first line followed by exactly one fenced `json` object per comment. Keep this sequence separate from ordinary receipts. Every review includes `head_sha`, `base_sha` (merge base), `pr_body_sha256`, `author_model`, `author_effort`, `round`, `reviewer_model`, `effort`, `verdict`, `review_id` (the provider receipt digest), `evidence_sha256` (the per-PR archive digest) and `findings` (stable IDs). This reader requires the current description digest throughout the sequence. Never substitute a different body or invent an earlier record.

- **Unchanged candidate.** Record Opus `APPROVE` followed by Astra `CLEAR`, both with empty findings. The final record uses `kind` of `grouped_review`, `verdict` of `RECORDED` and numeric comment IDs `technical` and `supplementary`. Astra contributes supplemental evidence and cannot supply an independent vote.
- **Corrected candidate.** Preserve all three rounds in order, two comments per round. The last parent needs Opus `APPROVE` and Astra `FINDINGS`. The final record uses `kind` of `builder_correction` and `verdict` of `BUILDER_FIXED`. Include `reviewed_parent`, `checks`, `check_run_id` (the Actions CI workflow run ID), and three ordered `rounds` with `round`, `head_sha`, `base_sha`, `technical` and `supplementary`. Supply exactly one entry in `fixes` per finding with `id`, `finding`, `correction`, regression command `test` and distinct observed `before` and `after` results. The reader checks ancestry, the single parent and the successful repository CI run for the corrected revision.

Both final records bind the candidate, merge base, body, author, effort, third round and per-PR digest using the same fields as above. Omit `reviewer_model`. Include `repo`, numeric `pull_number`, `target_sha`, `quota_evidence_sha256` and `mode` of `neon-quota-outage`. Only the exact original sequence qualifies. An intervening withdrawal, later objection, edited receipt or extra marked owner comment blocks it. Preserve objections. The reader never executes evidence or downloads candidate artifacts. Both paths require a successful current `validate` job. For a historical correction the attested run ID must match that current CI run. Its complete job listing must contain exactly one completed, successful `validate` belonging to that run. All other repository protections remain in force.

Run `npm test -- tests/review-models.test.ts tests/review-bound.test.ts tests/review-history.test.ts` for local fixtures. They never post statuses or launch reviews.
