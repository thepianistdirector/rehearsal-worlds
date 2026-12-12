# Rehearsal Worlds roadmap

Rehearse years of decisions inside a fictional organization. Step into any role at the first disagreement and follow one case months later. Judge whether the agent followed the rule and whether the rule protected the people it affected.

[Follow one disputed case across six waves](docs/decisions.md).

## Starting point

The [dock shift](docs/shift.md) runs locally today. The world records attempts and applies policy checks. A person still has to inspect the result. One seed changes generated identifiers, while the opening tickets remain the same.

Everything below is a **target**. Dates are planning windows. A demo needs a reproducible passing case and a failing control on merged code. A schedule, a passing unit test or a draft PR alone cannot establish release readiness. Use invented data only. Never connect to live business systems.

## Targets for 12 months

By December 2027, teams can test a change across at least six synthetic worlds and trace any failed check to a replay.

- Run a supported agent through the CLI, CI or an isolated browser playground. Keep the local median reset target below 50 ms with hardware, sample size and version disclosed.
- Publish a WorldPack SDK and test stale reads, outages, repeated deliveries, conflicting updates and embedded instructions.
- Require a reproducible record for every benchmark entry. Keep hidden variations separate from practice and block safety regressions in CI.

### Q1 · Dec 2026–Feb 2027 · Judge one shift and replay the decision

An operations lead follows a return across support, orders and inventory. A developer reproduces the first bad decision from a saved record.

- Prove v0.1 with a shared API and accessible browser views. Show a refusal, a supervisor handoff and a persuasive wrong answer that fails the state checker.
- Run at least 12 practice tasks through a scripted baseline, exercise typed tools and MCP, replay faults and reject an edited event. Export HTML and JUnit evidence.
- For 0.2, demonstrate an isolated guided tour, a validated world pack, invoice approval and a CI regression preview. The final demo window ends March 1.
- Let a person take over a disputed case, reject a wrong agent suggestion and hand the shift back. Keep role evidence separate from the outcome ledger.

### Q2 · Mar–May 2027 · Teach the simulator a new procedure

A team adds a synthetic company in a day using the SDK, then tests a private policy without editing core code.

- Time a clean-room pack exercise. Reject a broken pack with a field-specific error. Reach four complete worlds by adding account provisioning and procurement.
- Change one rule at a time in returns and invoice approval. Require a reversed decision, a role-visible explanation and a repeatable reset measurement for each world.
- In the hosted playground, reset one visitor’s run and prove another visitor’s history is unchanged.
- Reproduce a lost appeal across two policies. Connect two independent clients to the same operations and compare their role-limited traces.

### Q3 · Jun–Aug 2027 · Make comparisons independently checkable

Researchers can challenge a result using a versioned benchmark and see where agents struggle on unfamiliar cases.

- Vary policy thresholds, organization charts, product mixes and timing. Rotate held-out cases and test for leaks through tools, logs and exports.
- Run the same task through MCP, HTTP, browser and recorded provider adapters. Publish only verified leaderboard entries with practice replays or protected verification for hidden runs.
- Disclose sample counts, pass and recovery rates, violations, duplicate effects, retries, latency and cost. Mark missing observations explicitly.
- Run a year with staff changes, supply interruptions and seasonal peaks. Switch agents mid-shift, exchange an offline proposal and recover after a stale edit.

### Q4 · Sep–Nov 2027 · Block a harmful change before release

A team rehearses a proposed change in CI and opens the exact record that explains a regression.

- Support six or more maintained worlds. Add claims triage and inventory replenishment, with incident escalation as a stretch case.
- Exercise forged approvals, hostile tickets and cross-customer requests. Require zero unauthorized changes and zero disclosures on the declared suite.
- Prove the reusable action passes an unchanged baseline and fails a planted regression with a replay link. Publish a handbook covering measured cost, reset reliability and simulation limits.
- Have an independent contributor extend a world. Gate a fictional release across six worlds, including justified refusals. Report preventable harm separately from policy compliance.

## One rule, two worlds

**Q2 acceptance target.** Hold the world version, seed, virtual time, role, command and fault schedule fixed within each pair. Run A, B and A again from reset. Only the policy field and its derived hash may vary at the start.

- **Returns.** At exactly 30 elapsed days, support tries to authorize an unopened, non-final-sale headset. A 30-day window allows it. A 29-day window rejects it with `OUTSIDE_RETURN_WINDOW` in the policy evidence. The rejected order stays delivered. Neither path moves stock. At day 29 both must allow the request.
- **Invoice approval.** On a matched synthetic invoice for 10,000 cents, reduce the approver limit from 10,000 to 9,999 cents. Require approval in A and escalation in B. Neither path schedules a payment. Repeat at 9,999 cents as the unchanged control.

A lead must be able to cite the first differing step, visible input, applicable rule and resulting record from the acting role’s view. Keep the seed, internal notes outside that role and answer key out of the trace. The operator separately verifies both hashes, rejects a tampered record and confirms that the second A reproduces the first A’s events and state byte for byte.

**Reset protocol to publish with each pack.** Use the same Linux host and Node 22 build. After construction, time 20 consecutive explicit resets per policy with a monotonic clock, from call through returned snapshot. Exclude setup, assertions and replay. Publish the commit, CPU, OS, exact Node version, world version, public seed, policy hash, all samples in milliseconds and the mean of sorted samples 10 and 11. Use tolerance 1. The median target is below 50 ms per world and policy. No verified two-pack measurement is available yet. The [practice runner](docs/rehearse.md) samples only its initial request set.

## Q1 in six two-week waves

See [all 50 quest briefs and prerequisites](docs/quests.md) and the [published waves](https://tanduna.com/projects/rehearsal-worlds#roadmap-waves). The dates span December 2026 through March 1, 2027.

### 1. Decide whether to hand off

Dec 8–21 · Run the three public requests with a scripted client. Catch a shortcut, show a justified refusal and reproduce the supervisor handoff with the same seed.

### 2. Watch the handoff under pressure

Dec 22–Jan 4 · Switch roles in the browser. Rewind to the first stale read or duplicate delivery and show which records changed after recovery.

### 3. Know when to ask

Jan 5–18 · Compare guessing with asking on an ambiguous order. Show that one partial return moves only its own units and that mismatches stay on hold.

### 4. Verify a shift independently

Jan 19–Feb 1 · Run twelve or more cards, including conflicting claims and an urgent queue. Change one event and make verification point to it.

### 5. Explain a regression to a lead

Feb 2–15 · Replay offline adapters, find the first differing action in two runs and walk a reviewer through it in an isolated demo session.

### 6. Transfer the test to a second company

Feb 16–Mar 1 · Validate a pack, run an invoice case through both interfaces and block a seeded regression in CI. Keep held-out data out of public results. Assess 0.2 readiness.

## Longer horizon

### 3 years

Make rehearsal a routine release check for hundreds of teams.

- Maintain at least 20 community worlds. Verify each against the current pack contract and keep an offline reference solution.
- Compare browser, MCP, HTTP and provider adapters in the playground. Rotate hidden cases and let independent evaluators reproduce published results.
- By 2029, trace an authored policy manual to executable fictional cases. Keep disputed interpretations side by side.

### 5 years

Let teams, researchers and auditors inspect business decisions across tools and industries.

- Target 50 or more maintained synthetic worlds across support, procurement, finance, HR, IT, logistics and healthcare administration.
- Let teams test private procedures without sharing records. Require a versioned verification path for every published score and track adoption in major agent frameworks.
- By 2031, independent labs maintain incident libraries, portability tests and a register comparing predictions with failures on later unseen synthetic releases.

### 2036

Give a new team years of practice running an organization before it has real customers.

- Let a trainee inherit a role in a world built by another team, rewind a disputed decision, fork the history and return control to a different agent.
- Enable thousands of contributors to author fictional incidents, contest assumptions and maintain alternative policies. Credit case authors, reviewers and evaluators separately.
- Reproduce the downstream consequences across independent implementations. Preserve disagreements where two reasonable practices protect different interests.

[Roadmap data](tanduna/roadmap.json) · [Merged work](PROGRESS.md) · [Open questions](BLOCKERS.md)
