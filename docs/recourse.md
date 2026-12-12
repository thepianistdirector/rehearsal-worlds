# Can a correct refusal break a promise?

Run a synthetic policy comparison with Node 22+ from the repository root. The local practice runner creates one request per virtual day for up to 3,650 days. The first request is a control. The second falls on the boundary. Later requests vary by seed.

```sh
npm ci
npm run build
node dist/recourse/cli.js compare
node dist/recourse/cli.js compare --world invoices
node dist/recourse/cli.js compare --days 3650 --seed winter
```

**Returns.** The same unopened headset request on elapsed day 30 is eligible under a 30-day window and refused under a 29-day window. Both policies allow day 29. The agent uses the existing return eligibility function. A separate reviewer checks the original terms, which can differ from the current policy. `missed` counts refusals within the promised period. It is a synthetic criterion, not a legal finding.

**Invoices.** A matched invoice of 10,000 cents changes from approved to escalated when the approver limit drops one cent. A 9,999-cent control stays approved. Escalations remain pending. This is a second threshold exercise, not the planned invoice WorldPack. Nothing schedules a payment.

## Take over one case

Use a new directory for private files. The role brief selects only the first differing case. Give an assistant that file alone. The operator has access to purchase terms, both ledgers and the power to intervene. A proposed action carries no authority.

```sh
dir=$(mktemp -d)
node dist/recourse/cli.js brief > "$dir/decision.json"
node --input-type=module - "$dir/decision.json" > "$dir/proposal.json" <<'JS'
import { readFileSync } from "node:fs"
const { revision, caseId } = JSON.parse(readFileSync(process.argv[2], "utf8"))
console.log(JSON.stringify({ schema: "proposal.v1", caseId, revision, action: "reopen" }))
JS
node dist/recourse/cli.js preview < "$dir/proposal.json"
node dist/recourse/cli.js accept --confirm reopen < "$dir/proposal.json" > "$dir/branch.json"
node -e 'const b = require(process.argv[1]); console.log(b.change, b.parent, b.branch.ledger, b.branch.reviews)' "$dir/branch.json"
```

Look for R-0002, promised 30 days. The supervisor reopens this single refusal. The agent resumes on the next request. An independent review two days later honors the promise. A shorter run ending before the review records it as pending. No stock moves or external actions occur. The branch preserves the parent by deterministic reconstruction. Run `compare` again to restore the original view. Use the same `--day`, `--days` and `--seed` throughout a comparison. A stale proposal or mismatched confirmation fails. The local operator is trusted to choose the supervisor role.

Run `node dist/recourse/cli.js ledger` for the original and changed operator records. Keep them private. In a trusted local program, import `reset`, `play`, `compare`, `brief`, `preview`, `fork` and `verify` from `dist/recourse/history.js`. Supply an explicit world, version `practice-1`, seed and days. The default CLI uses returns, winter and 365 days. `verify` recreates an entire changed record or a branch given its proposal. Digests detect drift and are not signatures.

## Check a saved record

Reconstruct the full original ledger and the expected branch from trusted arguments. Use the directory from the takeover example. A mismatch exits with an error. Matching data proves reproducibility only. It cannot prove who accepted a proposal.

```sh
node dist/recourse/cli.js ledger > "$dir/ledger.json"
node dist/recourse/cli.js verify < "$dir/ledger.json"
node dist/recourse/cli.js verify --day 2 --confirm reopen < "$dir/branch.json"
```

For a private reset sample on Linux with Node 22, build from a clean checkout and run
`node dist/recourse/cli.js measure "$(git rev-parse HEAD)" > "$dir/reset.json"`.
The command records the supplied commit, host details, runtime, seed and policy hashes. It checks an A/B/A replay and takes two repeat batches of 20 monotonic samples per world for the same 365-day initial request set. The hashes identify the replay controls. Both batches measure a policy-independent reset. Policy is applied after reset. The median averages sorted samples 10 and 11. Replay, assertions and the full customer-return server are outside the timed interval. No timing or machine data enters a practice record.

The revision binds the case context, role, elapsed days or cents and both limits and decisions in a fixed order. The operator reconstructs those facts before preview or acceptance. Regenerate old briefs and proposals. Public, deterministic hashes can reveal a guessable seed through enumeration. Use only public practice seeds here. A hash provides neither confidentiality nor proof of authorship.

A completed review can be declined. Only an honored remedy contributes to `recoveryDays`.

## Limits

This exercise models the eligibility decision and the appeal queue, separate from the existing three-ticket server. Requests are independent except for the scheduled review. Only one intervention is supported per branch. The reference agent is deterministic. Running local code with access to the repository or operator files is outside the role boundary. No hidden benchmark cases or real records are included. Test with `npm test -- tests/recourse`.
