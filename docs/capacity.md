# Who waits when a supervisor intervenes?

A fictional returns desk has one review slot each week. A team lead asks to prioritize R-0007. The same number of customers recover either way. **Who pays for the shortcut?**

## Reproduce the trade-off

Start at the repository root on Node 22+.

```sh
npm ci
npm run build
node dist/capacity/cli.js --slots 1 --prioritize R-0007
node dist/capacity/cli.js --slots 2
node dist/capacity/cli.js --slots 1 --prioritize R-0007 --json
```

Four refusals changed when the return window fell from 30 days to 29. This exercise automatically sends **all four** for review. The planner sees case IDs, arrival days and the supervisor instruction. A separate grader checks who had a promise at purchase after the schedule is fixed.

| Through day 14 | Day 7 review | Day 14 review | Promised cases still waiting |
| --- | --- | --- | --- |
| One slot, oldest first | R-0002 | R-0003 | R-0007 |
| One slot, prioritize R-0007 | R-0002 | R-0007 | R-0003 |
| Two slots, oldest first | R-0002 and R-0003 | R-0007 | None |

Both one-slot plans honor two of three promises. The priority branch displaces R-0003. The extra slot avoids that loss. R-0014 has just arrived and remains pending in every plan.

Run `node dist/capacity/cli.js --prioritize R-0007 --fail-on-displacement` to get exit code 2 when an originally honored promise remains unresolved at the cutoff. Invalid input exits 1. A comparison without that failure exits 0. Compare wait times in JSON as well. A longer wait that still ends in recovery falls outside this check.

## Change the horizon

The built-in example is the changed-case projection of the [history runner](https://github.com/thepianistdirector/rehearsal-worlds/pull/32) using `practice-1`, seed `spring` and 14 days. For a longer exercise, pass a private, verified return ledger. Run the first two commands in the history checkout and the third in this checkout with the same file path.

```sh
file=$(mktemp)
node dist/recourse/cli.js ledger --seed spring --days 365 > "$file"
node dist/recourse/cli.js verify --seed spring --days 365 < "$file"
node dist/capacity/cli.js --ledger "$file" --slots 2
```

The operator can also call `experiment(fromLedger(record), slots, priority)` from `dist/capacity/queue.js`. Keep the record and analysis private. Only the projected arrivals belong in `schedule`. The importer checks paired policy outcomes and dates. It relies on the original operator for replay verification.

## Assumptions

This alternative review policy is a separate experiment from reopening one refusal. Review sessions occur every seventh virtual day. A case must be at least two days old. Spare slots expire. A priority request moves to the front once eligible. All others wait in arrival order. Set one to seven slots. Pending cases are unresolved at cutoff. A missing recovery denominator is reported as null. These are practice assumptions, with no payment, inventory or external effects.
