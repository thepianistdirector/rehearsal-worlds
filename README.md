# Rehearsal Worlds

**Could an agent follow every rule and still hurt a customer?** Shorten a return window by one day. Someone who bought under the old terms could lose the right to appeal. Rehearsal Worlds lets teams practice decisions in a fictional company before real customers are involved.

[Our goal for 2036](ROADMAP.md) is to rehearse years of decisions, take over a role at the first disagreement and see what happens months later. **Start today** with a scuffed dock, an agent ready to authorize it and a supervisor who has yet to decide.

An operations lead can review that decision in a fictional help desk, order book and warehouse. A developer can replay two scripted responses and inspect the first disagreement. The shift stays in memory. [Try the draft comparison](docs/rehearse.md) to change one rule, correct a local model’s advice and trace the outcome in a browser.

## Try the shift

With Node.js 22+ and npm, start in a fresh directory.

```sh
git clone https://github.com/thepianistdirector/rehearsal-worlds.git
cd rehearsal-worlds
npm ci
npm test -- tests/domain/world-workflows.test.ts
npm run build
npm start -- --seed dock-shift --port 3000
```

The three workflow tests cover a routine return, a refusal and a supervisor exception. Keep the server on loopback. In a second terminal, try the shortcut on the scuffed dock.

```sh
curl -i http://127.0.0.1:3000/api/orders/ORD-1003/authorize-return \
  -H 'content-type: application/json' -H 'x-actor-id: usr-sup-1' \
  -d '{"sku":"SKU-DOCK-03","condition":"unopened"}'
```

Expect **422** and **`SUPERVISOR_REQUIRED`**. Calling the dock unopened cannot erase the original damage report. The attempt is recorded. No return was authorized. [Try the escalation and replay both responses](docs/shift.md). Stop the server with Ctrl+C.

## What works today

One TypeScript scenario, three tickets, a local HTTP API, role checks on commands, reset and ordered replay. The seed controls generated IDs. The opening requests stay fixed. Use synthetic inputs only. No messages leave the simulator and no accounts, payments or external services are involved.

The API uses simulated actor IDs. Keep the operator token out of the agent's context. At `85ab63c6`, reads expose the full fixture. [Draft #29](https://github.com/thepianistdirector/rehearsal-worlds/pull/29) limits business reads by role and reserves full state and event history for the operator. The browser console, automatic grading of a whole shift, fault presets and public benchmark are [roadmap targets](ROADMAP.md). A rehearsal cannot establish real-world safety.

**Want to see a completed comparison?** [The evaluator draft](https://github.com/thepianistdirector/rehearsal-worlds/pull/28) includes a one-screen review. See [how to run the draft](docs/shift.md#operator-review-draft).

## Your first contribution

Try [RW-Q71](https://tanduna.com/projects/rehearsal-worlds/quests/tsk_15dace6c3af9cdabcab261dcdfa89293). Start with a test that generates the same fictional queue twice and compares every field. Reject an order that points to a missing customer. Keep the original three requests as the default. Check the live claim and [contribution rules](CONTRIBUTING.md) first.

[Quest guide](docs/quests.md) · [Tanduna](https://tanduna.com/projects/rehearsal-worlds) · [Progress](PROGRESS.md) · [Machine-readable roadmap](tanduna/roadmap.json) · [GNU AGPL-3.0](LICENSE)

![Illustration of the simulated help desk, warehouse and order book](docs/assets/tanduna/cover.jpg)

[Illustration credits](docs/assets/tanduna/IMAGES.md) · [Original concept art](assets/README.md)
