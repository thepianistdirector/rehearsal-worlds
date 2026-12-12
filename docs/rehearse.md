# Reopen a refusal and follow it through review

**Draft walkthrough.** These experiments run locally on invented cases. They are separate from the [merged dock shift](shift.md). An operations lead can start with the four-day example in [the report](https://github.com/thepianistdirector/rehearsal-worlds/pull/34). A developer can try the whole sequence below.

| Review | Inspect |
| --- | --- |
| [#32 · History](https://github.com/thepianistdirector/rehearsal-worlds/pull/32) | One unchanged control, two thresholds, one supervisor intervention and a reproducible record. |
| [#33 · Role view](https://github.com/thepianistdirector/rehearsal-worlds/pull/33) | A fallible local suggestion, browser preview, portable packet, callable operations, HTTP and MCP. |
| [#34 · Private report](https://github.com/thepianistdirector/rehearsal-worlds/pull/34) | Changed decisions, lost appeals and the outcome after correction. |
| [#35 · Review capacity](https://github.com/thepianistdirector/rehearsal-worlds/pull/35) | A supervisor helps one case while another waits past the cutoff. |

## Try the four drafts together

Start in a clone of this repository with Node 22+, npm, Git and Bash. Inspect the changes before running them. This builds pinned draft code in a fresh temporary directory. It leaves your checked-out files and branch alone. Keep using the same terminal.

```bash
set -eo pipefail
lab=$(mktemp -d)
history_ref=8001dd6d3bdc96afe5632835ed5ea937976d97a2
role_ref=191b71b8db38f8de2fa724813fe5c539d403cd3b
report_ref=b6cc0050c0ed1b4049545110de0fd3e4d47a464f
queue_ref=5567dccd4dccfaca8403d44a7edfa559d38bc8ce
git fetch --no-tags https://github.com/thepianistdirector/rehearsal-worlds.git \
  "$history_ref" "$role_ref" "$report_ref" "$queue_ref"
git archive "$history_ref" | tar -x -C "$lab"
git archive "$role_ref" src/exchange tests/exchange | tar -x -C "$lab"
git archive "$report_ref" src/inspection reports tests/inspection | tar -x -C "$lab"
git archive "$queue_ref" src/capacity tests/capacity | tar -x -C "$lab"
cd "$lab"
npm ci && npm run typecheck && npm test && npm run build
node dist/recourse/cli.js compare
node dist/recourse/cli.js ledger > ledger.json
node dist/recourse/cli.js verify < ledger.json
node dist/recourse/cli.js brief > decision.json
node dist/exchange/cli.js export decision.json packet
node dist/recourse/cli.js preview < packet/proposal.json
echo "$lab"
```

The first request is eligible under both rules. R-0002 arrived on day 30 after delivery. The new 29-day limit requires refusal. The local model suggests upholding it. The supervisor sees something the model cannot see. **The original purchase promised 30 days.** Keep the ledger, operator preview and report out of the role's context. Only the selected packet belongs with another reviewer.

## Correct the model

Save a separate proposal with the action changed to `reopen`. The role preview shows a hypothetical result. Check the terms again as supervisor. Stop before accepting if the case or terms differ.

```bash
node -e 'const p = require("./packet/proposal.json"); console.log(JSON.stringify({...p, action:"reopen"}))' > correction.json
node dist/exchange/cli.js preview decision.json correction.json
node dist/recourse/cli.js preview < correction.json
```

Alternatively, run `node dist/exchange/cli.js http decision.json`, open the printed loopback address and choose **Reopen for review**. Download the proposal and use that file for both previews and acceptance. Stop the server with Ctrl+C.

```bash
node dist/recourse/cli.js accept --confirm reopen < correction.json > branch.json
node dist/recourse/cli.js verify --day 2 --confirm reopen < branch.json
node dist/inspection/cli.js ledger.json branch.json > review.html
node dist/capacity/cli.js --prioritize R-0007
```

Open `review.html` locally. The agent resumed on day 3. The separate review honored R-0002 on day 4. The unchanged parent still shows 38 lost appeals in this 365-day practice fixture. Its branch shows 37. The last command runs a **different** 14-day fixture. Two promises are honored in either schedule, but prioritizing R-0007 displaces R-0003.

These are small, deterministic exercises. The three nearest examples from a pool of five vote on the suggested action. The role boundary assumes a trusted operator and a separate file handoff. The 3,650-day option generates one request a day. A full multi-role organization, hosted isolation and validation against unseen scenarios remain [targets](../ROADMAP.md).

## Check the example histories

From the same temporary directory, verify that the two fixtures and the spring queue match the runner. Changing elapsed days and the old decision while keeping the same revision must stop the exchange. A completed but declined review must contribute zero recovery days.

```bash
node --input-type=module <<'JS'
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { brief, ledger, preview, fork } from "./dist/recourse/history.js"
import { openCase } from "./dist/exchange/case.js"
import { project } from "./dist/inspection/report.js"
import { fromLedger, example } from "./dist/capacity/queue.js"
const setup = { world: "returns", version: "practice-1", seed: "winter", days: 365 }
const read = name => readFileSync(name, "utf8")
const view = brief(setup)
assert.equal(JSON.stringify(view, null, 2) + "\n", read("tests/exchange/example.json"))
assert.equal(JSON.stringify(ledger({...setup, days: 4}), null, 2) + "\n", read("tests/inspection/ledger.json"))
assert.deepEqual(fromLedger(ledger({...setup, seed: "spring", days: 14})), example())
const changed = {...view, value: 31, before: {...view.before, decision: "refused"}}
assert.throws(() => openCase(changed), /STALE_DECISION/)
const year = ledger(setup)
const corrected = project(year, JSON.parse(read("branch.json")))
assert.deepEqual([year.after.ledger.missed, corrected.correction.missed], [38, 37])
const day = year.after.events.find(e => e.value === 31).day
const proposal = {...openCase(brief(setup, day)).suggest().proposal, action: "reopen"}
const change = preview(setup, proposal, day)
const branch = fork(setup, proposal, "supervisor", day)
assert.equal(branch.ledger.recoveryDays, 0)
assert.match(project(year, {change, branch, parent: year.after.ledger}).correction.result, /declined/)
console.log("Checked the fixtures, the 38 to 37 correction and the declined review.")
JS
```
