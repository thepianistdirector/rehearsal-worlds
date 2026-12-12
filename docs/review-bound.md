# Check review evidence

From a trusted checkout of `main`, use Node 22 or later and run `node scripts/review-github.mjs preflight <PR-number>` before scheduling a review. A nonzero exit blocks the audit. This command only reads GitHub. It compares the local scripts, workflow and map to the default branch, checks the exact author and planned reviewers, and verifies that the active workflow has recorded a status for this head from the current default revision. Three recorded rounds stop new audits.

The consumer runs on the default branch after CI, on owner receipt changes and after changes to main. Its job records the decision. **Check the separate `review-bound` commit status** and the ordinary CI job. A successful recording job can report a blocked decision. A workflow in a draft cannot activate itself. Keep integration pending until the trusted consumer is running and all required checks pass.

## Owner receipts

Only the repository owner's GitHub account may attest to records. The owner verifies the original evidence privately before recording it. The reader checks identity, digests, consistency and ancestry. It cannot authenticate the contents of a private report from a digest alone. Keep reports, credentials and session links private. PR descriptions and native review summaries supply no verdict.

Use one PR discussion comment per record. Its first line must be exactly `<!-- review-bound v1 -->`. The remaining text must be one JSON object, without Markdown fences. Each object carries the following fields.

| Field | Required value |
| --- | --- |
| `repository`, `pr`, `authorId` | Exact owner/repository string, numeric PR number and numeric PR author account ID |
| `head`, `base` | Full lowercase commit IDs for the reviewed revision and its actual merge base with main |
| `author` | Original author identity with exact `model` and `effort` fields |
| `kind` | One record type below |

Use the trusted [model map](../.github/review-models.json) and explicit `high` or `xhigh` effort. A medium alias cannot qualify. Keep historical `gpt-6.2-astra` attribution intact. It cannot qualify as a current `gpt-6.3-astra` review. Evidence fields are full lowercase SHA-256 digests of the original artifacts. Never use a digest prefix or an invented value.

1. Before review, record one `author` entry with `mode` set to `standard` or `grouped` and a `reviewers` array of two exact model and effort objects. Author and reviewers must represent three different families. OpenAI work requires `claude-opus-5-5` and `gemini-4-neon`. Wait for the receipt workflow, then run preflight.
2. A `review` record carries `reviewer`, `verdict` and `evidence`. Two distinct current `APPROVE` records must match the plan. Conflicting, incomplete and stale records cannot satisfy the gate. Keep earlier outcomes attached to their actual revisions.
3. For a grouped correction, preserve three owner-attested `round` comments on the actual reviewed heads. Include numeric `round` from 1 through 3, `evidence`, a `findings` array of identifiers, and two objects with `model`, `effort` and `verdict`. The `technical` object records Opus with `APPROVE`, `CHANGES` or `NEEDS_EVIDENCE`. The `supplementary` object records Astra with `CLEAR`, `FINDINGS` or `UNVERIFIED`. Include findings for any outstanding issue.
4. On the corrected head, record `BUILDER_FIXED` with ordered numeric comment IDs in `roundIds`, the complete union of `findings`, a concrete `correction` summary and `before` and `after` objects. Each has the same `command`, its own `head`, `result` and distinct `evidence`. The failure must be `FAIL` at round three and the restored result `PASS` on the corrected descendant. The reader checks all three revisions against GitHub. This route preserves the earlier outcomes and cannot replace either independent approval.

Run `npm test -- tests/review-models.test.ts tests/review-bound.test.ts` for fixture-based checks. They never post statuses or launch reviews.
