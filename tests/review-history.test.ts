import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

const path = "../scripts/review-github.mjs";
const { evaluatePull, recordStatus } = await import(path);
const archive = JSON.parse(readFileSync(".github/grouped-reviews.json", "utf8"));
const astra = "gpt-6.3-astra";
const opus = "claude-opus-5-5";
const body = "Built-by: " + astra + "\nBuilt-by-effort: high";
const digest = (s: string) => createHash("sha256").update(s).digest("hex");
const target = "8".repeat(40);
const owner = { id: 81, login: "fixture", type: "User" };
const repo = { full_name: archive.repository, default_branch: "main", owner };
const marker = "<!-- review-bound v1 -->\n";
type Row = Record<string, unknown>;

function scenario(pr = 29) {
  const pin = archive.pulls[pr];
  const pull = { number: pr, state: "open", merged: false, user: owner, body, head: { sha: pin.candidate, repo },
    base: { ref: "main", sha: target, repo } };
  const run = { id: 123, repository: repo, head_repository: repo, event: "pull_request", path: ".github/workflows/ci.yml",
    head_sha: pin.candidate, status: "completed", conclusion: "success",
    pull_requests: [{ number: pr, head: pull.head, base: pull.base }] };
  const commit = { sha: pin.candidate, parents: [{ sha: pin.reviewed }] };
  const common = { author_model: astra, author_effort: "high", base_sha: pin.base, pr_body_sha256: digest(body) };
  const rows: Row[] = [];
  const fixed = pin.candidate !== pin.reviewed;
  const heads = pr === 31 ? ["0e781bbae21cf90931c0f2061f1e7e878244b26d",
    "43f97c38bfeb1e1efc68c4f218560a8eaf172e6c", pin.reviewed] : fixed ? ["16a9a860dc9e4f692b141c588659e95444eb9e5c",
    "c2d57e12c1969bffa914148c0f5945600aa0557a", pin.reviewed] : [pin.reviewed];
  const rounds = heads.map((head_sha, i) => {
    const round = fixed ? i + 1 : 3;
    const pair = { ...common, round, head_sha, effort: "high", evidence_sha256: pin.digest };
    const technical = rows.length * 10 + 10;
    rows.push({ ...pair, reviewer_model: opus, review_id: archive.sources[round].opus,
      verdict: pr === 31 && !i ? "CHANGES" : "APPROVE", findings: pr === 31 && !i ? ["T1"] : [] });
    rows.push({ ...pair, reviewer_model: astra, review_id: archive.sources[round].astra,
      verdict: fixed ? "FINDINGS" : "CLEAR", findings: fixed ? ["F" + round] : [] });
    return { round, head_sha, base_sha: pin.base, technical, supplementary: technical + 10 };
  });
  const attestation = { ...common, round: 3, target_sha: target, repo: repo.full_name, pull_number: pr,
    mode: "neon-quota-outage", quota_evidence_sha256: archive.quotaEvidence,
    evidence_sha256: pin.digest, head_sha: pin.candidate };
  rows.push(fixed ? { ...attestation, kind: "builder_correction", verdict: "BUILDER_FIXED",
    rounds, reviewed_parent: pin.reviewed, checks: "npm test", check_run_id: run.id,
    fixes: rows.flatMap(r => r.findings as string[]).map(id => ({ id, finding: "Lost time", correction: "Use replay time",
      test: "npm test", before: "Throws", after: "Returns a failed verdict" })) }
    : { ...attestation, ...rounds[0], kind: "grouped_review", verdict: "RECORDED" });
  const comments = rows.map((row, i) => ({
    id: 10 * (i + 1), user: owner, created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z",
    body: marker + "```json\n" + JSON.stringify(row) + "\n```",
  }));
  function edit(i: number, patch: Row) {
    comments[i]!.body = marker + "```json\n" + JSON.stringify({ ...rows[i], ...patch }) + "\n```";
  }
  const api = new Map<string, unknown>([
    ["pulls/" + pr, pull], ["branches/main", { commit: { sha: target } }],
    ["pulls?state=open", [pull]], ["issues/" + pr + "/comments", comments],
    ["commits/" + pin.candidate + "/statuses", []],
    ["commits/" + pin.candidate, commit], ["actions/runs/123", run],
    ["actions/workflows/ci.yml/runs?event=pull_request&head_sha=" + pin.candidate, { workflow_runs: [run] }],
    ["actions/runs/123/jobs", { total_count: 1, jobs: [{ run_id: 123, status: "completed", name: "validate", conclusion: "success" }] }],
  ]);
  for (const [i, sha] of [...heads, pin.candidate].entries()) {
    api.set("compare/" + target + "..." + sha, { merge_base_commit: { sha: pin.base } });
    if (i) api.set("compare/" + heads[i-1] + "..." + sha, { status: "ahead", merge_base_commit: { sha: heads[i-1] } });
  }
  const get = async (key: string) => {
    if (!api.has(key)) throw new Error("Unexpected query " + key);
    return api.get(key);
  };
  return { get, api, rows, edit, comments, pull, run, commit, check: async () => (await evaluatePull(repo, pr, get)).ok };
}

it("keeps the six historical entries separate from the model registry and the policy PR", () => {
  expect(digest(readFileSync(".github/grouped-reviews.json", "utf8")))
    .toBe("9cae05bfce18c7f3ae6796b214d9e40cce6e9fa9bb15e7afe4fae37506325ef6");
  expect(Object.keys(archive.pulls)).toEqual(["28", "29", "30", "31", "32", "33"]);
  expect(archive.repository).toBe("thepianistdirector/rehearsal-worlds");
});

it.each([29, 30, 32, 33, 28, 31])("verifies the complete owner chain for fixture %i", async pr => {
  const { get } = scenario(pr);
  const statuses: Row[] = [];
  await recordStatus(repo, pr, target, "fixture", get, async (_: string, data: Row) => statuses.push(data));
  expect(statuses).toEqual([expect.objectContaining({ context: "review-bound", state: "success" })]);
});

it.each([28, 29])("requires original receipts, exact scope and an uninterrupted final pair for %i", async pr => {
  const cases = [
    (x: Fixture) => x.comments.pop(),
    (x: Fixture) => { x.comments[0]!.user = { ...owner, id: 1 }; },
    (x: Fixture) => { x.comments[0]!.updated_at = "2026-01-02T00:00:00Z"; },
    (x: Fixture) => { x.comments[0]!.body = marker + "{bad"; },
    (x: Fixture) => { x.pull.body += "\nchanged"; },
    (x: Fixture) => { x.pull.user = { ...owner, id: 7 }; },
    (x: Fixture) => { x.pull.body = "Built-by: codex"; },
    (x: Fixture) => { x.pull.head = { ...x.pull.head, sha: "e".repeat(40) }; },
    (x: Fixture) => { x.pull.head.repo = { ...repo, full_name: "other/repo" }; },
    (x: Fixture) => { x.pull.body += "\nBuilt-by: " + astra; },
    (x: Fixture) => { x.comments[0]!.user = { ...owner, login: "other" }; },
    (x: Fixture) => x.edit(0, { effort: "medium" }),
    (x: Fixture) => x.edit(1, { reviewer_model: "gpt-6.2-astra" }),
    (x: Fixture) => x.edit(1, { verdict: "APPROVE" }),
    (x: Fixture) => x.edit(0, { reviewer_model: astra }),
    (x: Fixture) => x.edit(1, { verdict: "UNVERIFIED" }),
    (x: Fixture) => x.edit(0, { review_id: digest("other") }),
    (x: Fixture) => x.edit(1, { repo: "another/repo" }),
    (x: Fixture) => x.edit(0, { pull_number: 36 }),
    (x: Fixture) => x.edit(1, { target_sha: "1".repeat(40) }),
    (x: Fixture) => x.edit(x.rows.length - 1, { quota_evidence_sha256: digest("other") }),
    (x: Fixture) => x.edit(x.rows.length - 1, { target_sha: "c".repeat(40) }),
    (x: Fixture) => x.edit(x.rows.length - 1, { evidence_sha256: digest("other") }),
    (x: Fixture) => x.edit(x.rows.length - 1, { base_sha: "b".repeat(40) }),
    (x: Fixture) => x.comments.push({ ...x.comments[0]!, id: 99, body: marker + "REVOKED" }),
    (x: Fixture) => x.comments.splice(-2, 0, { ...x.comments[0]!, id: x.comments.at(-3)!.id + 1,
      body: marker + "```json\n" + JSON.stringify({ ...x.rows.at(-3), verdict: "CHANGES" }) + "\n```" }),
  ];
  for (const change of cases) {
    const x = scenario(pr);
    change(x);
    expect(await x.check(), change.toString()).toBe(false);
  }
});

type Fixture = ReturnType<typeof scenario>;
it("requires every finding, distinct observations, original rounds, one parent and repository CI", async () => {
  for (const change of [
    (x: Fixture) => x.edit(6, { rounds: [] }),
    (x: Fixture) => { x.commit.parents[0]!.sha = target; },
    (x: Fixture) => x.edit(0, { head_sha: target }),
    (x: Fixture) => x.edit(2, { review_id: archive.sources[1].opus }),
    (x: Fixture) => x.edit(6, { reviewed_parent: target }),
    (x: Fixture) => x.edit(6, { fixes: (x.rows[6]!.fixes as Row[]).map(f => ({ ...f, test: " " })) }),
    (x: Fixture) => x.api.set("actions/runs/123/jobs", { jobs: [] }),
    (x: Fixture) => x.api.set("actions/runs/123", { ...x.run, head_sha: target }),
    (x: Fixture) => x.api.set("actions/runs/123", { ...x.run, event: "push" }),
    (x: Fixture) => x.api.set("actions/runs/123", { ...x.run, pull_requests: [] }),
    (x: Fixture) => x.api.set("actions/runs/123", { ...x.run, pull_requests: [
      { number: 28, head: x.pull.head, base: { ref: "main", sha: "a".repeat(40) } }] }),
    (x: Fixture) => x.edit(6, { checks: "" }),
    (x: Fixture) => x.edit(6, { check_run_id: 456 }),
    (x: Fixture) => x.edit(4, { verdict: "CHANGES" }),
    (x: Fixture) => x.edit(1, { findings: ["extra"] }),
    (x: Fixture) => x.edit(6, { fixes: (x.rows[6]!.fixes as Row[]).slice(1) }),
    (x: Fixture) => x.edit(6, { fixes: (x.rows[6]!.fixes as Row[]).map(f => ({ ...f, after: f.before })) }),
    (x: Fixture) => x.commit.parents.push({ sha: target }),
    (x: Fixture) => { x.run.path = "other"; },
    (x: Fixture) => { x.run.conclusion = "failure"; },
    (x: Fixture) => { x.run.repository = { ...repo, full_name: "other/project" }; },
    (x: Fixture) => { x.run.head_repository = { ...repo, full_name: "other/project" }; },
    (x: Fixture) => { x.run.pull_requests[0]!.number = 1; },
  ]) {
    const x = scenario(28);
    change(x);
    expect(await x.check(), change.toString()).toBe(false);
  }
});

it("fails closed without a trusted archive and never authorizes the policy itself", async () => {
  const history = "../scripts/review-history.mjs";
  const { archived } = await import(history);
  const { comments, get, edit } = scenario();
  const pin = archive.pulls[29];
  const context = { pr: 29, head: pin.candidate, repository: repo.full_name, target, base: pin.base,
    author: { model: astra, effort: "high" }, body: digest(body), ownerId: owner.id, authorId: owner.id };
  expect(await archived(context, comments, get, archive)).toBe(true);
  expect(await archived(context, comments, get, {})).toBe(false);
  edit(2, { pull_number: 36 });
  expect(await archived({ ...context, pr: 36 }, comments, get, { ...archive, pulls: { 36: pin } })).toBe(false);
});

it("cannot publish success for ambiguous heads, changed evidence or an obsolete notification", async () => {
  for (const change of ["duplicate", "comment", "body", "event"]) {
    const { get, pull, comments, api } = scenario();
    if (change === "duplicate") api.set("pulls?state=open", [pull, { ...pull, number: 8 }]);
    let count = 0;
    const read = async (key: string) => {
      if (change === "comment" && key.endsWith("/comments") && ++count === 2) return comments.slice(1);
      if (change === "body" && key === "pulls/29" && ++count === 2) return { ...pull, body: body + "!" };
      return get(key);
    };
    const writes: Row[] = [];
    await recordStatus(repo, 29, target, "test", read, async (_: string, s: Row) => writes.push(s),
      change === "event" ? target : undefined);
    expect(writes.map(s => s.state), change).toEqual(change === "event" ? [] : ["failure"]);
  }
});

it("keeps notification code unprivileged and separate from the single status writer", () => {
  const wake = readFileSync(".github/workflows/review-metadata.yml", "utf8");
  expect(wake).toContain("permissions: {}");
  expect(wake).toContain("types: [edited]");
  expect(wake).not.toMatch(/checkout|artifact|token|uses:|pull_request_target|statuses:/);
  const writer = readFileSync(".github/workflows/review-bound.yml", "utf8");
  expect(writer).toContain("workflows: [CI, Review metadata]");
  expect(writer.match(/\w+: write/g)).toEqual(["statuses: write"]);
  expect(writer).not.toMatch(/artifact|pull_request_target|workflow_dispatch/);
});

it.each(["deleted", "edited"])("F1: keeps an owner withdrawal blocking after it is %s", async action => {
  const { get, api, comments, pull } = scenario();
  const previous = { ...comments[0]!, id: 40, body: marker + "REVOKED" };
  const comment = action === "deleted" ? previous :
    { ...previous, body: "Removed marker", updated_at: "2026-01-02T00:00:00Z" };
  if (action === "edited") comments.push(comment);
  const payload = { action, issue: { number: 29, pull_request: {} }, comment, changes: { body: { from: previous.body } } };
  const statuses: Row[] = [];
  api.set("commits/" + pull.head.sha + "/statuses", statuses);
  const post = async (_: string, data: Row) => statuses.unshift({ ...data, creator: { login: "github-actions[bot]" } });
  // The reduced comment list may already be visible on the first notification.
  await recordStatus(repo, 29, target, "fixture", get, post, undefined, payload);
  expect(statuses[0]!.state).toBe("failure");
  statuses.unshift(...Array.from({ length: 105 }, () => ({ context: "other" })));
  await recordStatus(repo, 29, target, "fixture", get, post);
  expect(statuses[0]!.state).toBe("failure");
});

it("F1: blocks an unverifiable history and accepts an intact growing sequence", async () => {
  const { get, api, comments, pull } = scenario();
  const path = "commits/" + pull.head.sha + "/statuses";
  const log: Row[] = [];
  const check = async () => {
    await recordStatus(repo, 29, target, "fixture", get, async (_: string, data: Row) =>
      log.unshift({ ...data, creator: { login: "github-actions[bot]" } }));
    return log[0]!.state;
  };
  api.set(path, log);
  const last = comments.pop()!;
  expect(await check()).toBe("failure");
  comments.push(last);
  expect(await check()).toBe("success");
  api.delete(path);
  expect(await check()).toBe("failure");
});

it("F3: rejects a corrected receipt borrowing validate from another run", async () => {
  const { api, run, check } = scenario(28);
  expect(await check()).toBe(true);
  const path = "actions/workflows/ci.yml/runs?event=pull_request&head_sha=" + run.head_sha;
  api.set(path, { workflow_runs: [{ ...run, id: 456 }, run] });
  api.set("actions/runs/456/jobs", { total_count: 1, jobs: [{ run_id: 456, status: "completed", name: "validate", conclusion: "success" }] });
  api.set("actions/runs/123/jobs", { total_count: 1, jobs: [{ run_id: 123, status: "completed", name: "validate", conclusion: "failure" }] });
  expect(await check()).toBe(false);
  api.set("actions/runs/123/jobs", { jobs: [] });
  expect(await check()).toBe(false);
});

it("F3: rejects incomplete or conflicting job listings on the attested run", async () => {
  const { api, check } = scenario(31);
  const job = { run_id: 123, status: "completed", name: "validate", conclusion: "success" };
  for (const jobs of [{ total_count: 2, jobs: [job] }, { total_count: 2, jobs: [job, job] },
    { total_count: 1, jobs: [{ ...job, run_id: 456 }] }, { total_count: 1, jobs: [{ ...job, status: "in_progress" }] }]) {
    api.set("actions/runs/123/jobs", jobs);
    expect(await check()).toBe(false);
  }
});

it("F1: refuses replacement of an observed objection even at the same comment count", async () => {
  const { comments, get, api, pull } = scenario();
  const log: Row[] = [];
  api.set("commits/" + pull.head.sha + "/statuses", log);
  const post = async (_: string, data: Row) => log.unshift({ ...data, creator: { login: "github-actions[bot]" } });
  const original = comments.pop()!;
  comments.push({ ...original, body: marker + "REVOKED" });
  await recordStatus(repo, 29, target, "fixture", get, post);
  expect(log[0]!.state).toBe("failure");
  comments.pop();
  comments.push({ ...original, id: 50 });
  await recordStatus(repo, 29, target, "fixture", get, post);
  expect(log[0]!.state).toBe("failure");
});
