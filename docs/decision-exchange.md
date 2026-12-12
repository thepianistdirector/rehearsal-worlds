# Give a second agent one decision

An operator selects a single public practice case. A local reviewer or tool-calling assistant sees the role's inputs and the two decisions. It can propose a change but cannot apply it. This works with the checked-in fictional example or a `decision.v1` brief produced by the companion recourse runner.

The two fixtures in `tests/exchange` come from the [history runner](https://github.com/thepianistdirector/rehearsal-worlds/pull/32). Use `node dist/recourse/cli.js brief` for example.json and add `--world invoices` for invoice.json. Both use winter, 365 days and practice-1. The exchange recomputes the visible facts digest before giving advice. The operator checks the same revision against the original run. Public hashes cannot conceal a guessable seed. Regenerate earlier packets.

## Without an account or MCP

Use Node 22+ from the repository root.

```sh
npm ci
npm run build
casefile=tests/exchange/example.json
node dist/exchange/cli.js suggest "$casefile"
packet=$(mktemp -d)/review
node dist/exchange/cli.js export "$casefile" "$packet"
cat "$packet/README.md"
node dist/exchange/cli.js preview "$casefile" "$packet/proposal.json"
```

A three-nearest-neighbor classifier votes to uphold this refusal. It compares days outside each limit with five fictional examples using Manhattan distance. The votes and distances are visible in `analysis.json`. The examples are intentionally fallible. They carry no information about the customer's purchase terms. There is no remote model, entitlement or performance claim.

The example's day-30 purchase promise makes this suggestion wrong. Edit the action in `proposal.json` from `uphold` to `reopen` and repeat the preview. Expect `reopened` with `applied: false`. Keep the packet private and give another agent only the intended files. Return just the proposal. Export always creates a new directory so an existing manual edit survives retries. Invoices have no return intervention and produce no proposal file.

## Read the same case from a client

```sh
node dist/exchange/cli.js http tests/exchange/example.json
```

The command prints a loopback address with an ephemeral port. Open the address to review one suggestion. Choose **Reopen for review**. Check the preview and download the proposal. The browser receives the same limited view and cannot apply a change.

GET `/api/decision`, `/api/explanation` and `/api/advice` return the selected record, the rule change and the local suggestion. POST a proposal object to `/api/preview`. The server accepts the exact loopback origin and local clients without an Origin header. It is read-only, intended for a trusted single-user machine. Other local processes can read the selected case. Stop with Ctrl+C.

For an MCP stdio client, use `node` with absolute paths to `dist/exchange/cli.js`, the argument `mcp` and the selected decision JSON path, in that order. The protocol version is 2025-06-18. The callable module `openCase` from `dist/exchange/case.js` exposes the same four operations via `call(name, args)`.

| Tool | Arguments |
| --- | --- |
| `decision.read` | Empty object |
| `divergence.explain` | Empty object |
| `proposal.suggest` | Empty object |
| `proposal.preview` | Exact proposal object with schema, caseId, revision and action |

The host process chooses the file. A tool cannot select a different case, read a directory or grant itself supervisor access. The parser rejects extra fields. A revision is a drift check, not proof of origin. Do not give clients operator files, tokens or a hidden evaluation split. A client's own sign-in and costs remain separate. No specific editor integration is certified.

## Operator handoff

When the recourse runner is present, create the case with `node dist/recourse/cli.js brief`. After the visible preview, the supervisor must preview **again** against the original setup on the operator side. Only there are the original terms visible. The supervisor can reject, manually edit or explicitly accept. Changed case IDs and revisions fail closed. Run `npm test -- tests/exchange` to exercise the file boundary, HTTP and MCP messages.
