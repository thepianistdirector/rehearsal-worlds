import { createHash } from "node:crypto";
import { expect, it } from "vitest";
import { readFileSync } from "node:fs";

const consumer = "../scripts/review-bound.mjs";
const { decide, preflight, historicalFamily } = await import(consumer);
const id = (model: string, effort = "high") => ({ model, effort });
const author = id("gpt-6.3-astra");
const opus = id("claude-opus-5-5");
const neon = id("gemini-4-neon");
const hash = (char: string) => char.repeat(40);
const proof = (char: string) => char.repeat(64);
const scope = { repository: "fixture/practice", pr: 7, head: hash("a"), base: hash("b"), authorId: 12 };
const description = "Built-by: gpt-6.3-astra\nBuilt-by-effort: high\n## Grouped review evidence\nAPPROVE";
const binding = { target_sha: hash("9"), pr_body_sha256: createHash("sha256").update(description).digest("hex") };
const env = { ...scope, author, body: binding.pr_body_sha256, target: binding.target_sha, ownerId: 99, validate: true, deployed: true };
const record = (data: object, index = 1, user = env.ownerId) => ({
  id: index, user: { id: user, type: "User", login: "fixture" },
  created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z",
  body: "<!-- review-bound v1 -->\n" + JSON.stringify({ ...scope, ...binding, author, ...data }),
});
const plan = { kind: "author", mode: "standard", reviewers: [opus, neon] };
const approval = (reviewer: typeof author, evidence: string) =>
  ({ kind: "review", reviewer, verdict: "APPROVE", evidence });
const first = approval(opus, proof("1"));
const second = approval(neon, proof("2"));
const valid = [record(plan), record(first, 2), record(second, 3)];

it("requires an owner-authenticated plan and two separate current approvals", () => {
  expect(decide(env, valid).ok).toBe(true);
  expect(decide(env, [...valid, { id: 8, body: "## Grouped review evidence" }]).ok).toBe(true);
  expect(decide({ ...env, validate: false }, valid).ok).toBe(false);
  expect(decide(env, [record(plan), record(first, 2), record(second, 3, 12)]).ok).toBe(false);
  expect(decide(env, [...valid, record({ ...first, verdict: "CHANGES" }, 4)]).ok).toBe(false);
});

it.each([
  ["missing", []],
  ["partial", valid.slice(0, 2)],
  ["old head", [valid[0], valid[1], record({ ...second, head: hash("c") }, 3)]],
  ["wrong merge base", [valid[0], valid[1], record({ ...second, base: hash("c") }, 3)]],
  ["other PR", [record({ ...plan, pr: 8 }), ...valid.slice(1)]],
  ["other repository", [record({ ...plan, repository: "other/repo" }), ...valid.slice(1)]],
  ["different author", [record({ ...plan, authorId: 1 }), ...valid.slice(1)]],
  ["relabeled author", [valid[0], valid[1], record({ ...second, author: opus }, 3)]],
  ["self approval", [valid[0], valid[1], record({ ...second, reviewer: author }, 3)]],
  ["same family twice", [valid[0], valid[1], record({ ...second, reviewer: opus }, 3)]],
  ["unknown model", [valid[0], record({ ...first, reviewer: id("opus") }, 2), valid[2]]],
  ["medium effort", [valid[0], record({ ...first, reviewer: id(opus.model, "medium") }, 2), valid[2]]],
  ["missing effort", [valid[0], record({ ...first, reviewer: { model: opus.model } }, 2), valid[2]]],
  ["same receipt", [valid[0], valid[1], record({ ...second, evidence: first.evidence }, 3)]],
  ["malformed", [...valid, { ...record({}, 4), body: "<!-- review-bound v1 -->\n{" }]],
] as const)("blocks %s evidence", (_, items) => {
  expect(decide(env, items).ok).toBe(false);
});

it("keeps historical model identity separate from new work", () => {
  expect(historicalFamily("gpt-6.2-astra")).toBe("openai");
  expect(historicalFamily("gpt-6.3-astra-high")).toBeUndefined();
  for (const invalid of [id("gpt-6.2-astra"), id(author.model, "medium"), id(author.model, "unknown")]) {
    expect(preflight(env, [record({ ...plan, author: invalid })]).ok).toBe(false);
  }
  const openAIPlan = { ...plan, author: opus, reviewers: [author, neon] };
  const reviewer = (effort: string) => ({ ...author, effort });
  expect(decide({ ...env, author: opus }, [record(openAIPlan), record({ ...first, author: opus, reviewer: author }, 2),
    record({ ...second, author: opus }, 3)]).ok).toBe(true);
  expect(preflight({ ...env, author: opus }, [record({ ...openAIPlan, reviewers: [reviewer("medium"), neon] })]).ok).toBe(false);
});

it("blocks audit startup without a live consumer, receipt path or independent models", () => {
  expect(preflight(env, [record(plan)]).ok).toBe(true);
  expect(preflight(env, [record({ ...plan, mode: "grouped" })]).ok).toBe(true);
  expect(preflight({ ...env, deployed: false }, valid).ok).toBe(false);
  expect(preflight(env, []).ok).toBe(false);
  expect(preflight(env, [record(plan, 1, 12)]).ok).toBe(false);
  for (const reviewers of [[opus, author], [neon, id("gemini-4-neon-high")], [opus, id("gemini-4-neon-medium")]]) {
    expect(preflight(env, [record({ ...plan, reviewers })]).ok).toBe(false);
  }
});

function grouped() {
  const heads = ["c", "d", "e"].map(hash);
  const rounds = heads.map((head, i) => ({
    kind: "round", round: i + 1, head, evidence: proof(String(i + 3)),
    technical: { ...opus, verdict: ["CHANGES", "APPROVE", "NEEDS_EVIDENCE"][i] },
    supplementary: { ...author, verdict: "FINDINGS" }, findings: ["F1"],
  }));
  const test = { command: "npm test -- fixture", head: heads[2], result: "FAIL", evidence: proof("6") };
  const fix = { kind: "BUILDER_FIXED", roundIds: [10, 11, 12], correction: "Use replay time", findings: ["F1"],
    before: test, after: { ...test, head: scope.head, result: "PASS", evidence: proof("7") } };
  const full = [record({ ...plan, mode: "grouped" }), ...valid.slice(1),
    ...rounds.map((r, i) => record(r, 10 + i)), record(fix, 13)];
  return { context: { ...env, lineage: heads }, full, fix, rounds };
}

it("binds all three rounds, original dispositions and two test outcomes without granting a builder vote", () => {
  const { context, full, fix, rounds } = grouped();
  expect(decide(context, full)).toMatchObject({ ok: true, route: "BUILDER_FIXED" });
  expect(decide(context, full.filter(c => c.id !== 2)).ok).toBe(false);
  expect(decide(context, full.filter(c => c.id !== 10)).ok).toBe(false);
  expect(decide(context, full.slice(0, -1)).ok).toBe(false);
  expect(decide(context, [...full, record({ ...rounds[2], round: 4 }, 14)]).ok).toBe(false);
  expect(preflight(context, full).ok).toBe(false);
  expect(decide({ ...context, lineage: [] }, full).ok).toBe(false);
  for (const change of [{ roundIds: [10, 11] }, { findings: [] }, { correction: "" },
    { after: fix.before }, { before: { ...fix.before, result: "PASS" } },
    { after: { ...fix.after, command: "other" } }]) {
    expect(decide(context, [...full.slice(0, -1), record({ ...fix, ...change }, 13)]).ok).toBe(false);
  }
  for (const change of [{ technical: { ...author, verdict: "APPROVE" } },
    { supplementary: { ...author, verdict: "APPROVE" } }, { evidence: "" }, { round: 4 }]) {
    const items = full.map(c => c.id === 10 ? record({ ...rounds[0], ...change }, 10) : c);
    expect(decide(context, items).ok).toBe(false);
  }
});

it("uses only trusted default-branch automation and keeps CI independent", () => {
  const workflow = readFileSync(".github/workflows/review-bound.yml", "utf8");
  expect(workflow).toContain("workflow_run:");
  expect(workflow).toContain("issue_comment:");
  expect(workflow).toContain("ref: \${{ github.sha }}");
  expect(workflow).not.toMatch(/pull_request_target|head_sha|npm (ci|install)|secrets\.|contents: write/);
});

const adapter = "../scripts/review-github.mjs";
const { evaluatePull, eventPulls, readyForAudit } = await import(adapter);

function fixture() {
  const repo = { full_name: scope.repository, permissions: { push: true }, owner: { id: env.ownerId, login: "fixture" }, default_branch: "main" };
  const pull = { state: "open", number: scope.pr, user: { id: scope.authorId },
    base: { ref: "main", sha: hash("9"), repo }, head: { sha: scope.head },
    body: description, locked: false };
  const run = { id: 4, path: ".github/workflows/ci.yml", repository: repo, status: "completed", head_sha: scope.head, event: "pull_request", conclusion: "success",
    pull_requests: [{ number: scope.pr, head: { sha: scope.head }, base: { sha: pull.base.sha } }] };
  const api = new Map<string, unknown>([
    ["pulls/7", pull], ["branches/main", { commit: { sha: pull.base.sha } }],
    ["pulls?state=open", [pull]], ["user", repo.owner],
    ["compare/" + pull.base.sha + "..." + scope.head, { merge_base_commit: { sha: scope.base } }],
    ["issues/7/comments", valid],
    ["actions/workflows/ci.yml/runs?event=pull_request&head_sha=" + scope.head, { workflow_runs: [run] }],
    ["actions/runs/4/jobs", { total_count: 1, jobs: [{ run_id: 4, status: "completed", name: "validate", conclusion: "success" }] }],
    ["commits/" + scope.head + "/statuses", [{ context: "review-bound", state: "success",
      creator: { login: "github-actions[bot]" }, target_url: "https://github.com/fixture/practice/actions/runs/55" }]],
    ["actions/runs/55", { path: ".github/workflows/review-bound.yml", status: "completed", head_sha: pull.base.sha, workflow_id: 6, conclusion: "success", event: "issue_comment" }],
    ["actions/workflows/review-bound.yml", { id: 6, state: "active", path: ".github/workflows/review-bound.yml" }],
  ]);
  const get = async (key: string) => {
    if (!api.has(key)) throw new Error("Unexpected route " + key);
    return api.get(key);
  };
  return { repo, pull, get, api, run };
}

it("uses the real merge base, CI job and owner receipts and ignores PR prose", async () => {
  const { repo, get, api, pull } = fixture();
  expect(await evaluatePull(repo, 7, get)).toMatchObject({ head: scope.head, ok: true });
  api.set("issues/7/comments", []);
  expect((await evaluatePull(repo, 7, get)).ok).toBe(false);
  api.set("issues/7/comments", valid);
  api.set("compare/" + pull.base.sha + "..." + scope.head, { merge_base_commit: { sha: hash("8") } });
  expect((await evaluatePull(repo, 7, get)).ok).toBe(false);
  api.set("compare/" + pull.base.sha + "..." + scope.head, { merge_base_commit: { sha: scope.base } });
  api.set("actions/runs/4/jobs", { total_count: 1, jobs: [{ run_id: 4, status: "completed", name: "validate", conclusion: "failure" }] });
  expect((await evaluatePull(repo, 7, get)).ok).toBe(false);
});

it("confirms grouped commits against the GitHub comparison graph", async () => {
  const { repo, get, api, pull } = fixture();
  const { context, full } = grouped();
  api.set("issues/7/comments", full);
  for (const [i, h] of context.lineage.entries()) {
    api.set("compare/" + pull.base.sha + "..." + h, { merge_base_commit: { sha: scope.base } });
    api.set("compare/" + h + "..." + (context.lineage[i + 1] ?? scope.head), { merge_base_commit: { sha: h } });
  }
  expect(await evaluatePull(repo, 7, get)).toMatchObject({ ok: true, route: "BUILDER_FIXED" });
  api.set("compare/" + hash("e") + "..." + scope.head, { merge_base_commit: { sha: hash("f") } });
  expect((await evaluatePull(repo, 7, get)).ok).toBe(false);
});

it("checks workflow availability and a successful execution at the trusted revision before preflight", async () => {
  const { repo, get, api, pull } = fixture();
  expect((await readyForAudit(repo, 7, get)).ok).toBe(true);
  api.set("actions/runs/55", { head_sha: pull.base.sha, workflow_id: 7, conclusion: "success", event: "issue_comment" });
  expect((await readyForAudit(repo, 7, get)).ok).toBe(false);
  api.set("commits/" + scope.head + "/statuses", []);
  expect((await readyForAudit(repo, 7, get)).ok).toBe(false);
  api.set("actions/workflows/review-bound.yml", { state: "disabled_manually" });
  expect((await readyForAudit(repo, 7, get)).ok).toBe(false);
});

it("routes only the trusted CI run, owner comment or default-branch refresh", async () => {
  const { repo, pull, run, api, get } = fixture();
  const comment = { issue: { number: 7, pull_request: {} }, comment: { user: { id: 99 } } };
  expect(await eventPulls(repo, "issue_comment", comment, get)).toEqual([7]);
  expect(await eventPulls(repo, "issue_comment", { ...comment, comment: { user: { id: 3 } } }, get)).toEqual([]);
  expect(await eventPulls(repo, "workflow_run", { workflow_run: run }, get)).toEqual([7]);
  api.set("pulls?state=open&base=main", [pull]);
  expect(await eventPulls(repo, "push", { ref: "refs/heads/main" }, get)).toEqual([7]);
  expect(await eventPulls(repo, "push", { ref: "refs/heads/topic" }, get)).toEqual([]);
});

it("does not accept a successful consumer run from another target or a receipt from another writer", async () => {
  const { repo, get, api } = fixture();
  api.set("actions/runs/55", { head_sha: hash("d"), workflow_id: 6, conclusion: "success", event: "push" });
  expect((await readyForAudit(repo, 7, get)).ok).toBe(false);
  api.set("commits/" + scope.head + "/statuses", [{ context: "review-bound",
    creator: { login: "other" }, target_url: "https://github.com/fixture/practice/actions/runs/55" }]);
  api.delete("actions/runs/55");
  expect((await readyForAudit(repo, 7, get)).ok).toBe(false);
});

it("only records a result for an unchanged open PR on the trusted branch", async () => {
  const { repo, get, pull, api } = fixture();
  const { recordStatus } = await import(adapter);
  const writes: Array<[string, { state: string; context: string }]> = [];
  const write = async (path: string, data: { state: string; context: string }) => writes.push([path, data]);
  await recordStatus(repo, 7, pull.base.sha, "test-run", get, write);
  expect(writes[0]).toMatchObject(["statuses/" + scope.head, { context: "review-bound", state: "success" }]);
  api.set("issues/7/comments", []);
  await recordStatus(repo, 7, pull.base.sha, "test-run", get, write);
  expect(writes[1]![1].state).toBe("failure");
  await expect(recordStatus(repo, 7, hash("d"), "test-run", get, write)).rejects.toThrow();
  let reads = 0;
  const changed = async (key: string) => key === "pulls/7" && ++reads > 1
    ? { ...pull, head: { sha: hash("f") } } : get(key);
  await expect(recordStatus(repo, 7, pull.base.sha, "test-run", changed, write)).rejects.toThrow();
  expect(writes).toHaveLength(2);
});

it("requires the exact live declaration, unedited plan and target for ordinary reviews", async () => {
  for (const change of ["body", "target", "edit", "withdrawal", "alias"]) {
    const { repo, pull, get, api } = fixture();
    if (change === "body") pull.body += "!";
    if (change === "target") api.set("branches/main", { commit: { sha: hash("f") } });
    if (change === "edit") api.set("issues/7/comments", [{ ...valid[0], updated_at: "later" }, ...valid.slice(1)]);
    if (change === "withdrawal") api.set("issues/7/comments", [...valid, record({ verdict: "CHANGES" }, 4)]);
    if (change === "alias") api.set("issues/7/comments", [record({ ...plan, reviewers: [opus, id("gemini-4-neon-high")] }),
      valid[1], record(approval(id("gemini-4-neon-high"), proof("2")), 3)]);
    expect((await evaluatePull(repo, 7, get)).ok, change).toBe(false);
  }
});

it("stops preflight on locked, stale, unavailable or untrusted receipt paths", async () => {
  for (const reason of ["locked", "writer", "target", "status", "body"]) {
    const { repo, pull, get, api } = fixture();
    if (reason === "locked") pull.locked = true;
    if (reason === "writer") api.set("user", { id: 1 });
    if (reason === "target") api.set("branches/main", { commit: { sha: hash("1") } });
    if (reason === "body") pull.body += "changed";
    if (reason === "status") api.set("commits/" + scope.head + "/statuses", [{ context: "review-bound",
      state: "failure", description: "Invalid evidence", creator: { login: "github-actions[bot]" },
      target_url: "https://github.com/fixture/practice/actions/runs/55" }]);
    expect((await readyForAudit(repo, 7, get)).ok, reason).toBe(false);
  }
});

it("accepts only a genuine missing-votes status before spending a review", async () => {
  const { repo, get, api, pull } = fixture();
  const { recordStatus } = await import(adapter);
  api.set("issues/7/comments", [valid[0]]);
  const post = async (_: string, data: object) => api.set("commits/" + scope.head + "/statuses",
    [{ ...data, creator: { login: "github-actions[bot]" } }]);
  const url = "https://github.com/fixture/practice/actions/runs/55";
  await recordStatus(repo, 7, pull.base.sha, url, get, post);
  expect((await readyForAudit(repo, 7, get)).ok).toBe(true);
  api.set("issues/7/comments", [...valid, record({ ...first, verdict: "CHANGES" }, 4)]);
  // The notification may still be queued while the previous status is visible.
  expect((await readyForAudit(repo, 7, get)).ok).toBe(false);
  await recordStatus(repo, 7, pull.base.sha, url, get, post);
  expect((await readyForAudit(repo, 7, get)).ok).toBe(false);
});

it("rejects unresolved findings or unverified supplementary evidence", () => {
  expect(decide(env, [valid[0], record({ ...first, findings: ["F"] }, 2), valid[2]]).ok).toBe(false);
  const { context, full, rounds } = grouped();
  const unresolved = record({ ...rounds[0], supplementary: { ...author, verdict: "UNVERIFIED" } }, 10);
  expect(decide(context, full.map(c => c.id === 10 ? unresolved : c)).ok).toBe(false);
});

it("F1: refuses a shorter ordinary history after an observed withdrawal", async () => {
  const { repo, get, api, pull } = fixture();
  const { recordStatus } = await import(adapter);
  const statuses: object[] = [];
  api.set("commits/" + scope.head + "/statuses", statuses);
  const check = async () => {
    let state = "";
    await recordStatus(repo, 7, pull.base.sha, "test", get, async (_: string, data: { state: string }) => {
      state = data.state;
      statuses.unshift({ ...data, creator: { login: "github-actions[bot]" } });
    });
    return state;
  };
  expect(await check()).toBe("success");
  api.set("issues/7/comments", [...valid, record({ ...first, verdict: "CHANGES" }, 4)]);
  expect(await check()).toBe("failure");
  api.set("issues/7/comments", valid);
  expect(await check()).toBe("failure");
  expect(await check()).toBe("failure");
});

async function groupedWriter(count: number) {
  const { repo, get, api, pull } = fixture();
  const { recordStatus } = await import(adapter);
  const { full, context } = grouped();
  const records = [full[0]!, ...full.slice(3, 3 + count)];
  api.set("issues/7/comments", records);
  const heads = context.lineage.slice(0, count);
  for (const [i, h] of heads.entries()) {
    api.set("compare/" + pull.base.sha + "..." + h, { merge_base_commit: { sha: scope.base } });
    api.set("compare/" + h + "..." + (heads[i + 1] ?? scope.head), { merge_base_commit: { sha: h } });
  }
  const check = async () => {
    const url = "https://github.com/fixture/practice/actions/runs/55";
    let state = "";
    await recordStatus(repo, 7, pull.base.sha, url, get, async (_: string, data: { state: string }) => {
      state = data.state;
      api.set("commits/" + scope.head + "/statuses", [{ ...data, creator: { login: "github-actions[bot]" } }]);
    });
    return [state, (await readyForAudit(repo, 7, get)).ok];
  };
  return { records, check, api };
}

it.each([0, 1, 2])("F2: allows preflight without approval after %i grouped rounds", async count => {
  const { check } = await groupedWriter(count);
  expect(await check()).toEqual(["failure", true]);
});

it("F2: blocks round four, broken lineage, bad CI, invalid evidence and premature votes", async () => {
  expect(await (await groupedWriter(3)).check()).toEqual(["failure", false]);
  for (const change of ["ancestry", "CI", "gap", "proof", "vote", "effort", "fix", "unverified"]) {
    const { records, check, api } = await groupedWriter(2);
    const { rounds, fix } = grouped();
    if (change === "ancestry") api.delete("compare/" + hash("c") + "..." + hash("d"));
    if (change === "CI") api.set("actions/runs/4/jobs", { jobs: [] });
    if (change === "gap") records.splice(1, 1);
    if (change === "proof") records[2] = record({ ...rounds[1], evidence: rounds[0]!.evidence }, 11);
    if (change === "vote") records.push(record(first, 12), record(second, 13));
    if (change === "effort") records[1] = record({ ...rounds[0], supplementary: { ...author, effort: "medium", verdict: "CLEAR" } }, 10);
    if (change === "fix") records.push(record(fix, 13));
    if (change === "unverified") records[1] = record({ ...rounds[0], supplementary: { ...author, verdict: "UNVERIFIED" } }, 10);
    expect(await check(), change).toEqual(["failure", false]);
  }
});
