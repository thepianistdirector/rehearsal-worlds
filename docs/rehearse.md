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
history_ref=b06fc56c284338071415df399804d606209b44a2
role_ref=3c35d5a67eaead7976a5fe1a156d6c1540f8df83
report_ref=3a3c194c9ace840a44da83217fbf2a74b0bd48e7
queue_ref=debc5fed242ffa8630668dbd56efd8d67cb9b221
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

These are small, deterministic exercises. The local model votes among five examples. The role boundary assumes a trusted operator and a separate file handoff. The 3,650-day option generates one request a day. A full multi-role organization, hosted isolation and validation against unseen scenarios remain [targets](../ROADMAP.md).
