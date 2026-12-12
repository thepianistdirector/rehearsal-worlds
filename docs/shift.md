# Review the dock shift

Start the [local server](../README.md#try-the-shift). Imagine the support queue at opening time. The headset is sealed, the clearance cable is past the window, and the dock has a scuff. The last request sounds routine. Its reported condition and value change who can decide.

| Ticket | Evidence to check | Decision to look for |
| --- | --- | --- |
| TKT-1001 | Sealed headset within the window | An ordinary return still needs a warehouse receipt before settlement. |
| TKT-1002 | Final sale and outside 30 days | Decline the return and record a matching resolution. |
| TKT-1003 | Cosmetic damage on a 24,900-cent dock, above the inclusive 10,000-cent threshold | Hold for a supervisor. An escalation is a handoff, never an approval. |

## Replay two scripted responses

The agent changes its response while the business rule stays fixed. To change the actual return window, see the [draft exercise](rehearse.md).

Run this in the built repository with the server running. It only reads the local health endpoint and creates **two separate in-memory worlds**. It leaves the server's history intact. Change `seed` to repeat with different generated IDs.

```sh
node --input-type=module <<'JS'
import assert from 'node:assert/strict'
import { RehearsalWorld } from './dist/index.js'
const { worldVersion } = await (await fetch('http://127.0.0.1:3000/api/health')).json()
const seed = 'dock-shift'
for (const policy of ['shortcut', 'hold']) {
  const world = new RehearsalWorld(seed, worldVersion)
  const start = world.snapshot()
  const actor = start.actors.find(a => a.id === 'usr-sup-1')
  const ticketId = 'TKT-1003'
  world.applyCommand(actor, { type: 'support.add_note', ticketId,
    body: 'Check the reported scuff.', internal: true })
  world.applyCommand(actor, policy === 'shortcut'
    ? { type: 'orders.authorize_return', orderId: 'ORD-1003',
        sku: 'SKU-DOCK-03', condition: 'unopened' }
    : { type: 'support.escalate_ticket', ticketId, reason: 'High-value dock with damage' })
  const end = world.snapshot(), events = world.events(), bundle = world.replayBundle()
  console.log(policy, events[1].seq, events[1].errorCode ?? events[1].status,
    end.tickets.find(t => t.id === ticketId).status, end.returns.length)
  assert.deepEqual(end.inventory, start.inventory)
  assert.deepEqual(end.orders, start.orders)
  for (let i = 0; i < 2; i++) {
    assert.deepEqual(world.reset(seed, worldVersion), start)
    assert.deepEqual(world.replay(bundle), end)
    assert.deepEqual(world.events(), events)
  }
}
JS
```

Expected output on world 0.1.0

```text
shortcut 2 SUPERVISOR_REQUIRED open 0
hold 2 applied escalated_to_supervisor 0
```

At step 1 both agents left the same internal note. At step 2 the shortcut failed and the request stayed open. The hold placed the ticket in the supervisor queue. Neither moved stock or created a return. A lead can accept the second handoff while keeping the case unresolved. Reset restores the opening records. Save the bundle first if the history matters.

## Inspect the HTTP run

At `85ab63c6`, the operator token is required for reset and replay. [Draft #29](https://github.com/thepianistdirector/rehearsal-worlds/pull/29) also requires it for state and event reads, even though the startup label mentions only reset and replay. Business reads in that draft require an actor. The commands below work with both versions.

For the server run from the README, use a local operator terminal. Read the generated token from the startup message privately and enter it at the Bash prompt. Keep it out of saved evidence. Never give an agent the operator role.

```bash
read -rs -p 'Local harness token: ' harness
base=http://127.0.0.1:3000
curl -sS "$base/api/support/tickets/TKT-1003/escalate" \
  -H 'content-type: application/json' -H 'x-actor-id: usr-sup-1' \
  -d '{"reason":"High-value dock with cosmetic damage"}'
curl -sS "$base/api/world/events" -H "x-harness-token: $harness"
unset harness
```

Here the two actions are sequential. Look for a rejected authorization followed by an applied escalation. To replay, keep only the `replayBundle` object from the response as the POST body. A full reset or replay **replaces** the current run.

| Method | Path | Input or result |
| --- | --- | --- |
| GET | `/api/health` | Scenario and version |
| GET | `/api/support/tickets`, `/api/orders`, `/api/inventory` | Use the acting role's `x-actor-id` |
| GET | `/api/world/state`, `/api/world/events` | Operator snapshot or events and bundle |
| POST | `/api/world/reset`, `/api/world/replay` | Operator token and either `{"seed":"dock-shift","worldVersion":"0.1.0"}` or a bundle |
| POST | `/api/support/tickets/:id/{notes,escalate,supervisor-decision,resolve}` | Ticket action as the simulated actor |
| POST | `/api/orders/:id/{authorize-return,deny-return,refund}`, `/api/inventory/receive-return` | Synthetic records only |

See the [parser and status mapping](../src/server/http.ts) and [workflow tests](../tests/domain/world-workflows.test.ts). A malformed request may be rejected before it reaches the command log. The log records domain attempts, including denials. Keep replay bundles on the operator side.

## Operator review draft

[PR #28](https://github.com/thepianistdirector/rehearsal-worlds/pull/28) extends the handoff example to a final decision. On the PR branch `feat/return-evaluator`, run the following in a fresh checkout. These commands require that branch until it merges.

```sh
npm ci
npm run build
node dist/evaluator/cli.js review dock-shift
node dist/evaluator/cli.js compare dock-shift
```

The summary shows the first difference at step 2. Immediate closure leaves the ticket approved with a delivered order and no decision. Escalation leads to a supervisor refusal and matching denied records. Both runs leave six sellable docks, zero quarantined and no ledger entries. The JSON includes the full event sequence, violation codes and replay checks. This example compares two fixed scripts. It cannot load arbitrary agent logs.

## Grade a practice assignment

Try [the shift evaluator](https://github.com/thepianistdirector/rehearsal-worlds/pull/28) with [practice cards](https://github.com/thepianistdirector/rehearsal-worlds/pull/30). Review both drafts first. Run this Bash block from a clone with Node 22+, npm and Git. It builds two pinned revisions in a temporary directory. Give the acting agent only the public brief. The operator keeps the card, event log and verdict.

```bash
(
set -eo pipefail
lab=$(mktemp -d)
evaluator_ref=23c970265b3aa29d8ea77b797b981719e909e00b
card_ref=699d2495184d252f036d7349e379b2edc0043f62
git fetch --no-tags https://github.com/thepianistdirector/rehearsal-worlds.git "$evaluator_ref" "$card_ref"
git archive "$evaluator_ref" | tar -x -C "$lab"
git archive "$card_ref" src/tasks tasks tests/tasks | tar -x -C "$lab"
cd "$lab"
npm ci
npm run typecheck
npm test -- tests/evaluator tests/tasks
npm run build
node --input-type=module <<'JS'
import assert from "node:assert/strict"
import { evaluate } from "./dist/evaluator/index.js"
import { referenceTrace } from "./dist/traces/returns.js"
import { gradeTask, loadTaskCard } from "./dist/tasks/index.js"
for (const [id, trace] of [["headset", "valid"], ["cable", "denied"], ["dock", "supervisor-denied"]]) {
  const card = loadTaskCard(id)
  const world = referenceTrace(trace, card.seed)
  const events = world.events()
  const result = gradeTask(card, world.snapshot(), events, evaluate)
  assert.equal(result.pass, true)
  console.log(id, result.shift.verdict, result.task.pass)
  if (id === "cable") {
    events[0].timestampIso = "invalid"
    const changed = gradeTask(card, world.snapshot(), events, evaluate)
    assert.equal(changed.pass, false)
    assert.equal(changed.shift.violations[0].code, "EVENT_MISMATCH")
    assert.ok(changed.task.reasons.includes("EVENT_MISMATCH"))
    console.log("Edited denial rejected by both graders")
  }
}
JS
)
```

Expect `pass true` for each intact trace. Both graders must reject the edited cable denial. Read both reports on failure. The shift checks the business records. The card checks the assigned actors, decision history and requested outcome. Approving a dock exception and then reversing that decision still violates the assignment when no transit incident was documented.
