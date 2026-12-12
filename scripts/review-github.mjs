// Node 22, no installation and no execution of candidate files or artifacts.
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { decide, pendingRounds, preflight, reviewLineage } from "./review-bound.mjs";
import { archived, bodyDigest, declaration, ownerComments, removedReceipt } from "./review-history.mjs";

const repository = "thepianistdirector/rehearsal-worlds";
const validSha = s => typeof s === "string" && /^[a-f0-9]{40}$/.test(s);
const validNumber = n => Number.isSafeInteger(n) && n > 0;
const missing = "Need two current independent approvals";
const waiting = "Grouped review pending";
const canPlan = result => result.reason === missing || result.reason === waiting;
const blocked = { ok: false, reason: "No verified current receipts" };

export async function eventPulls(repo, event, payload, get) {
  if (event === "issue_comment") {
    return payload.issue?.pull_request && payload.comment?.user?.id === repo.owner.id ? [payload.issue.number] : [];
  }
  const run = payload.workflow_run;
  if (event === "workflow_run" && run?.event === "pull_request") {
    if (!validSha(run.head_sha)) return [];
    return (await get("pulls?state=open")).filter(p => p.head.sha === run.head_sha).map(p => p.number);
  }
  if (event === "push" && payload.ref === "refs/heads/main") {
    return (await get("pulls?state=open&base=main")).map(p => p.number);
  }
  return [];
}

async function mergeBase(get, base, head) {
  if (!validSha(head) || !validSha(base)) throw new Error("Invalid ref");
  if (base === head) return base;
  const result = await get("compare/" + base + "..." + head);
  if (!validSha(result.merge_base_commit?.sha)) throw new Error("Missing merge base");
  return result.merge_base_commit.sha;
}

function targetsMain(repo, pull, pr) {
  return validNumber(pr) && pull.number === pr && pull.state === "open" && !pull.merged && validSha(pull.head.sha) &&
    repo.default_branch === "main" && pull.base.ref === "main" && pull.base.repo.full_name === repo.full_name;
}

// Use the existing append-only status history only as a veto. A previous
// decision cannot authorize a vote. Every observed prefix must still exist.
const withdrawn = pr => "Owner receipt removed or edited on PR " + pr;
const stamp = (pr, comments) => " #" + pr + "/" + comments.length + "/" + bodyDigest(JSON.stringify(comments));

async function receipts(get, repo, pr, head) {
  const comments = ownerComments(await get("issues/" + pr + "/comments"), repo.owner);
  const history = await get("commits/" + head + "/statuses");
  if (!Array.isArray(history)) throw new Error("Missing review status history");
  const prefix = " #" + pr + "/";
  const seen = new Set();
  for (const status of history) {
    if (status.context !== "review-bound" || status.creator?.login !== "github-actions[bot]") continue;
    const message = status.description ?? "";
    if (message === withdrawn(pr)) throw new Error("Owner receipt removed");
    const offset = message.indexOf(prefix);
    if (offset < 0 || seen.has(message)) continue;
    const count = Number(message.slice(offset + prefix.length).split("/")[0]);
    if (!validNumber(count) || count > comments.length ||
        message.slice(offset) !== stamp(pr, comments.slice(0, count))) throw new Error("Review history changed");
    seen.add(message);
  }
  return comments;
}

async function evidence(repo, pull, get) {
  const pr = pull.number;
  const head = pull.head.sha;
  const target = (await get("branches/main")).commit.sha;
  const author = declaration(pull.body);
  if (!validNumber(repo.owner.id) || !validNumber(pull.user.id) || !author || pull.base.sha !== target) {
    throw new Error("Missing identity or stale target");
  }
  const base = await mergeBase(get, target, head);
  const comments = await receipts(get, repo, pr, head);
  return { comments, context: { repository: repo.full_name, ownerId: repo.owner.id, author,
    authorId: pull.user.id, pr, head, base, target, body: bodyDigest(pull.body) } };
}

// A status follows a SHA across PRs. Check for competing heads across all targets.
async function unchanged(get, repo, pr, binding) {
  const matches = (await get("pulls?state=open")).filter(p => p.head.sha === binding.head);
  const comments = await receipts(get, repo, pr, binding.head);
  return matches.length === 1 && matches[0].number === pr &&
    (await get("branches/main")).commit.sha === binding.target &&
    JSON.stringify(comments) === JSON.stringify(binding.receipts);
}

async function validatedRun(get, pull) {
  const path = "actions/workflows/ci.yml/runs?event=pull_request&head_sha=" + pull.head.sha;
  const run = (await get(path)).workflow_runs.find(r => r.head_sha === pull.head.sha &&
    r.path === ".github/workflows/ci.yml" && r.repository?.full_name === pull.base.repo.full_name &&
    r.event === "pull_request" && r.pull_requests.some(p => p.number === pull.number &&
      p.head.sha === pull.head.sha && p.base.sha === pull.base.sha));
  if (!validNumber(run?.id) || run.status !== "completed" || run.conclusion !== "success") return false;
  const { jobs, total_count } = await get("actions/runs/" + run.id + "/jobs");
  if (!Array.isArray(jobs) || jobs.length !== total_count) return false;
  const matches = jobs.filter(j => j.name === "validate");
  const job = matches[0];
  if (matches.length !== 1 || job.run_id !== run.id || job.status !== "completed" ||
      job.conclusion !== "success") return false;
  return run.id;
}

export async function evaluatePull(repo, pr, get) {
  const pull = await get("pulls/" + pr);
  if (!targetsMain(repo, pull, pr)) return { ...blocked, skip: true };
  const binding = { head: pull.head.sha, target: pull.base.sha, description: pull.body, authorId: pull.user.id };
  try {
    const { comments, context } = await evidence(repo, pull, get);
    binding.receipts = comments;
    binding.stamp = comments.length ? stamp(pr, comments) : "";
    const validatedRunId = await validatedRun(get, pull);
    if (!validatedRunId) return { ...binding, ...blocked };
    if (comments.some(c => c.body.includes("```"))) {
      const ok = pull.head.repo?.full_name === repo.full_name && pull.user.login === repo.owner.login &&
        await archived({ ...context, validatedRunId }, comments, get);
      return { ...binding, ok, route: "historical" };
    }
    const pending = pendingRounds(context, comments);
    const lineage = pending ?? reviewLineage(context, comments);
    for (const [i, head] of lineage.entries()) {
      if (await mergeBase(get, pull.base.sha, head) !== context.base ||
          await mergeBase(get, head, lineage[i + 1] ?? context.head) !== head) return { ...binding, ...blocked };
    }
    if (pending !== undefined) return { ...binding, ok: false, reason: waiting };
    return { ...binding, ...decide({ ...context, lineage, validate: true }, comments) };
  } catch {
    return { ...binding, ...blocked };
  }
}

export async function readyForAudit(repo, pr, get, tip) {
  try {
    return await checkReader(repo, pr, get, tip);
  } catch {
    return blocked;
  }
}

async function checkReader(repo, pr, get, tip) {
  const pull = await get("pulls/" + pr);
  if (!targetsMain(repo, pull, pr) || pull.locked || !repo.permissions?.push ||
      (await get("user")).id !== repo.owner.id || (tip && tip !== pull.base.sha)) return blocked;
  const { comments, context } = await evidence(repo, pull, get);
  const path = "actions/workflows/review-bound.yml";
  const workflow = await get(path);
  // Only a current decision or a verified planning state can open preflight.
  const statuses = await get("commits/" + context.head + "/statuses");
  const status = statuses.find(s => s.context === "review-bound");
  const prefix = "https://github.com/" + repo.full_name + "/actions/runs/";
  if (!["success", "failure"].includes(status?.state)) return blocked;
  const id = status?.target_url?.startsWith(prefix) ? status.target_url.slice(prefix.length) : "";
  if (!/^[1-9][0-9]*$/.test(id) || status.creator?.login !== "github-actions[bot]") return blocked;
  // A newly submitted objection may be visible before the writer has run.
  const live = await evaluatePull(repo, pr, get);
  if (JSON.stringify(live.receipts) !== JSON.stringify(comments) || live.head !== context.head ||
      (status.state === "success" ? !live.ok : !canPlan(live) || status.description !== live.reason + live.stamp)) return blocked;
  const run = await get("actions/runs/" + id);
  const current = await get("pulls/" + pr);
  const deployed = workflow.path === ".github/workflows/review-bound.yml" && run.path === workflow.path &&
    run.status === "completed" && targetsMain(repo, current, pr) && !current.locked &&
    current.body === pull.body && current.head.sha === context.head && current.base.sha === context.target &&
    current.user.id === context.authorId && await unchanged(get, repo, pr, { ...context, receipts: comments }) &&
    workflow.state === "active" && validNumber(workflow.id) && run.workflow_id === workflow.id &&
    run.head_sha === pull.base.sha && run.conclusion === "success" &&
    ["issue_comment", "workflow_run", "push"].includes(run.event);
  return preflight({ ...context, deployed }, comments);
}

async function request(path, body) {
  const headers = { Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" };
  if (process.env.GITHUB_TOKEN) headers.Authorization = "Bearer " + process.env.GITHUB_TOKEN;
  const route = path === "user" ? "user" : "repos/" + repository + (path ? "/" + path : "");
  const response = await fetch("https://api.github.com/" + route, {
    method: body ? "POST" : "GET", redirect: "error", headers,
    body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) throw new Error("GitHub request failed: " + response.status);
  return response.json();
}

async function get(path) {
  if (!path.endsWith("/comments") && !path.endsWith("/statuses") && !path.startsWith("pulls?")) return request(path);
  const all = [];
  for (let page = 1; ; page++) {
    const batch = await request(path + (path.includes("?") ? "&" : "?") + "per_page=100&page=" + page);
    if (!Array.isArray(batch)) throw new Error("Incomplete GitHub listing");
    all.push(...batch);
    if (batch.length < 100) return all;
  }
}

export async function recordStatus(repo, pr, trusted, run, get, post, triggerHead, event) {
  if (!validNumber(pr)) throw new Error("Invalid PR");
  const result = await evaluatePull(repo, pr, get);
  if (result.skip || (triggerHead !== undefined && result.head !== triggerHead)) return;
  const removed = removedReceipt(event, repo.owner, result.receipts);
  if (removed) Object.assign(result, blocked);
  if (result.ok || canPlan(result)) {
    try {
      if (!await unchanged(get, repo, pr, result)) Object.assign(result, blocked);
    } catch {
      Object.assign(result, blocked);
    }
  }
  const current = await get("pulls/" + pr);
  if (!targetsMain(repo, current, pr) || current.head.sha !== result.head || current.base.sha !== result.target ||
      current.base.sha !== trusted) throw new Error("PR or trusted revision changed");
  if (current.body !== result.description || current.user.id !== result.authorId) Object.assign(result, blocked);
  const success = result.route === "historical" ? "Verified pinned historical evidence and CI" :
    "Two independent approvals and current validation verified";
  const summary = result.ok ? success : canPlan(result) ? result.reason : "Missing or invalid review evidence or CI";
  await post("statuses/" + result.head, {
    context: "review-bound", state: result.ok ? "success" : "failure", target_url: run,
    description: removed ? withdrawn(pr) : summary + (result.stamp ?? ""),
  });
  console.log("PR", pr, result.head, result.ok ? "verified" : "blocked");
}

async function main() {
  const repo = await get("");
  if (repo.full_name !== repository || repo.default_branch !== "main") throw new Error("Wrong repository");
  if (process.argv[2] === "preflight") {
    const pr = Number(process.argv[3]);
    if (!validNumber(pr)) throw new Error("Specify a PR number");
    const tip = (await get("commits/main")).sha;
    if (!validSha(tip)) throw new Error("Unknown default branch revision");
    for (const file of [".github/workflows/review-bound.yml", ".github/review-models.json",
      ".github/workflows/review-metadata.yml", ".github/grouped-reviews.json",
      "scripts/review-bound.mjs", "scripts/review-github.mjs", "scripts/review-history.mjs"]) {
      const live = await get("contents/" + file + "?ref=" + tip);
      const local = readFileSync(new URL("../" + file, import.meta.url));
      if (live.encoding !== "base64" || !local.equals(Buffer.from(live.content, "base64"))) {
        throw new Error("Consumer or policy differs from main");
      }
    }
    const result = await readyForAudit(repo, pr, get, tip);
    console.log(result.ok ? "Preflight passed" : result.reason);
    if (!result.ok) process.exitCode = 1;
    return;
  }
  const env = process.env;
  if (env.GITHUB_REPOSITORY !== repository || env.GITHUB_REF !== "refs/heads/main" ||
      !env.GITHUB_TOKEN || !validSha(env.GITHUB_SHA)) throw new Error("Trusted workflow required");
  const payload = JSON.parse(readFileSync(env.GITHUB_EVENT_PATH, "utf8"));
  if (payload.repository?.id !== repo.id) throw new Error("Wrong event repository");
  const numbers = await eventPulls(repo, env.GITHUB_EVENT_NAME, payload, get);
  const run = "https://github.com/" + repository + "/actions/runs/" + env.GITHUB_RUN_ID;
  for (const pr of new Set(numbers)) {
    await recordStatus(repo, pr, env.GITHUB_SHA, run, get, request, payload.workflow_run?.head_sha, payload);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(() => {
    console.error("Review check blocked. Verify deployment, PR binding and the GitHub receipt path.");
    process.exitCode = 1;
  });
}
