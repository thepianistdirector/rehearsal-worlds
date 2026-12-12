# Review a policy change offline

An operator can use this standalone report to find a compliant decision that cost a fictional customer an appeal. From the repository root with Node 22 or later, run the four-day practice example.

```sh
npm ci
npm run build
node dist/inspection/cli.js tests/inspection/ledger.json > review.html
```

Open the local file in a browser with JavaScript enabled. The report starts at the first difference. Both days 2 and 4 changed, but only R-0002 lost a promised appeal. Select **Lost appeals** to isolate it. A colored segment jumps to a representative case in the period with priority given to lost appeals. Use the slider or Previous and Next to visit every matching record.

**Save reopening proposal** downloads a scoped suggestion. It cannot apply changes. An operator with the [history runner](https://github.com/thepianistdirector/rehearsal-worlds/pull/32) can inspect the terms and confirm a new branch. For the included fixture use seed `winter`, four days and the downloaded R-0002 file. Run these commands at the corresponding project roots.

```sh
node dist/recourse/cli.js preview --days 4 --day 2 < R-0002-proposal.json
node dist/recourse/cli.js accept --days 4 --day 2 --confirm reopen < R-0002-proposal.json > branch.json
node dist/inspection/cli.js tests/inspection/ledger.json branch.json > corrected.html
```

The new view shows a completed review on day 4 alongside the original refusal. Earlier cutoffs leave the review pending. The parent remains intact. Use a new output filename each time.

For other runs, supply the operator's `ledger.v1` file and the same seed, day and horizon when previewing. The matched invoice example shows outstanding escalations and offers no reopening action. Keep ledgers, reports and branches private. They contain operator findings. Give an agent only its selected role brief.

This renderer checks the structure, paired requests, rules, counts and single intervention. It cannot authenticate the origin of private findings or reconstruct a hidden seed. Verify the run with the trusted operator first. The report needs no server, network or external assets.
