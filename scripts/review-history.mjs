// Local adaptation of the Build Commons receipt contract at 83ac4e327a241276479d77bacda5b25272d54f85.
// Historical records can identify a pinned outcome. They cannot add candidates.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { historicalFamily } from "./review-bound.mjs";

const archive = JSON.parse(readFileSync(new URL("../.github/grouped-reviews.json", import.meta.url)));
const opus = "claude-opus-5-5";
const astra = "gpt-6.3-astra";
const text = x => typeof x === "string" && x.trim().length > 0;
const digest = x => text(x) && /^[0-9a-f]{64}$/.test(x);
const high = x => x === "high" || x === "xhigh";
const marker = "<!-- review-bound v1 -->";
export const bodyDigest = body => createHash("sha256").update((body ?? "").trim()).digest("hex");

// The final round is pinned by the archive. The two earlier rounds for the
// corrected candidates must reproduce their own actual review history.
const parents = {
  28: ["16a9a860dc9e4f692b141c588659e95444eb9e5c", "c2d57e12c1969bffa914148c0f5945600aa0557a"],
  31: ["0e781bbae21cf90931c0f2061f1e7e878244b26d", "43f97c38bfeb1e1efc68c4f218560a8eaf172e6c"],
};

export function declaration(body) {
  const lines = (body ?? "").split(/\r?\n/);
  const values = key => lines.filter(line => line.startsWith(key)).map(line => line.slice(key.length).trim());
  const models = values("Built-by:");
  const efforts = values("Built-by-effort:");
  if (models.length !== 1 || efforts.length !== 1 || !high(efforts[0])) return;
  return { model: models[0], effort: efforts[0] };
}

// The notification may be the last surviving copy of an erased objection.
export function removedReceipt(event, owner, comments) {
  if (!event || event.comment?.user?.id !== owner.id) return false;
  const markedOrUnknown = body => !text(body) || body.trimStart().startsWith(marker);
  if (event.action === "created" && comments && event.comment.body?.trimStart().startsWith(marker)) {
    return !comments.some(c => c.id === event.comment.id && c.body === event.comment.body);
  }
  if (event.action === "deleted") return markedOrUnknown(event.comment.body);
  return event.action === "edited" &&
    (markedOrUnknown(event.changes?.body?.from) || markedOrUnknown(event.comment.body));
}

export function ownerComments(comments, owner) {
  const records = [];
  for (const c of comments) {
    if (c.user?.id !== owner.id || !c.body?.trimStart().startsWith(marker)) continue;
    if (!text(owner.login) || c.user.login?.toLowerCase() !== owner.login.toLowerCase() ||
        c.user.type !== "User" || !Number.isSafeInteger(c.id) || c.id <= (records.at(-1)?.id ?? 0) ||
        !Number.isFinite(Date.parse(c.created_at)) || c.created_at !== c.updated_at) {
      throw new Error("Ambiguous or edited owner receipt");
    }
    records.push({ id: c.id, body: c.body, user: { id: c.user.id, type: c.user.type }, created: c.created_at });
  }
  return records;
}

function parse(comment) {
  const block = comment.body.trimEnd().match(/^<!-- review-bound v1 -->\r?\n```json\s+([\s\S]*?)\s*```$/);
  if (!block) throw new Error("Missing original fenced receipt");
  const row = JSON.parse(block[1]);
  if (!row || typeof row !== "object" || Array.isArray(row)) throw new Error("Invalid owner record");
  return row;
}

function verifiedPair(pair, step, pin, context, sources, findings) {
  const { author, body, pr } = context;
  const round = step.round;
  const final = round === pin.round;
  const expected = final ? pin.reviewed : parents[pr]?.[round - 1];
  if (!expected || step.head_sha !== expected || step.base_sha !== pin.base ||
      step.technical !== pair[0].id || step.supplementary !== pair[1].id) return false;
  for (const [i, role] of ["opus", "astra"].entries()) {
    const row = pair[i].value;
    const verdict = final ? pin[role] : i === 1 ? "FINDINGS" : pr === 31 && round === 1 ? "CHANGES" : "APPROVE";
    if ((row.repo !== undefined && row.repo !== context.repository) ||
        (row.pull_number !== undefined && row.pull_number !== pr) ||
        (row.target_sha !== undefined && row.target_sha !== context.target)) return false;
    if (row.kind !== undefined || row.reviewer_model !== (i ? astra : opus) || !high(row.effort) ||
        row.author_model !== astra || row.author_effort !== author.effort ||
        row.head_sha !== expected || row.base_sha !== pin.base || row.pr_body_sha256 !== body ||
        row.round !== round || row.verdict !== verdict || !digest(row.review_id) ||
        row.review_id !== sources?.[round]?.[role] || row.evidence_sha256 !== pin.digest ||
        !Array.isArray(row.findings) || !row.findings.every(text) ||
        new Set(row.findings).size !== row.findings.length ||
        Boolean(row.findings.length) !== ["CHANGES", "FINDINGS"].includes(verdict)) return false;
    for (const finding of row.findings) findings.add(finding);
  }
  return pair[0].value.review_id !== pair[1].value.review_id;
}

async function verifiedCorrection(record, context, findings, get) {
  if (!Array.isArray(record.fixes) || !findings.size || !text(record.checks) ||
      !Number.isSafeInteger(record.check_run_id) || record.check_run_id <= 0 ||
      record.check_run_id !== context.validatedRunId) return false;
  for (const fix of record.fixes) {
    if (!findings.delete(fix?.id) ||
        ![fix.finding, fix.correction, fix.test, fix.before, fix.after].every(text) ||
        fix.before.trim() === fix.after.trim()) return false;
  }
  if (findings.size) return false;
  const commit = await get("commits/" + context.head);
  if (commit.sha !== context.head || commit.parents.length !== 1 ||
      commit.parents[0].sha !== record.reviewed_parent) return false;
  const run = await get("actions/runs/" + record.check_run_id);
  return run.id === record.check_run_id && run.path === ".github/workflows/ci.yml" &&
    run.event === "pull_request" && run.status === "completed" && run.conclusion === "success" &&
    run.repository?.full_name === context.repository && run.head_repository?.full_name === context.repository &&
    run.head_sha === context.head && run.pull_requests.some(p => p.number === context.pr &&
      p.head?.sha === context.head && p.base?.ref === "main" && p.base.sha === context.target);
}

export async function archived(context, comments, get, registry = archive) {
  const { repository, pr, head, base, target, author, body, ownerId, authorId } = context;
  const pin = registry?.pulls?.[pr];
  if (historicalFamily(opus) !== "anthropic" || historicalFamily(astra) !== "openai") return false;
  if (!pin || pr === 36 || registry.repository !== repository || !ownerId || ownerId !== authorId ||
      author?.model !== astra || !high(author.effort) || pin.candidate !== head || pin.base !== base ||
      pin.round !== 3 || pin.opus !== "APPROVE" || !digest(pin.digest) || !digest(registry.quotaEvidence) ||
      registry.quotaEvidence === pin.digest) return false;
  const fixed = pin.candidate !== pin.reviewed;
  // Require precisely the original pair(s) and final receipt, in order. Never
  // skip an intervening objection, an unparseable owner comment or a later withdrawal.
  if (comments.length !== (fixed ? 7 : 3)) return false;
  const records = comments.map(c => ({ id: c.id, value: parse(c) }));
  const last = records.pop().value;
  if (last.repo !== repository || last.pull_number !== pr || last.target_sha !== target ||
      last.head_sha !== head || last.base_sha !== base || last.round !== pin.round ||
      last.pr_body_sha256 !== body || last.author_model !== astra || last.author_effort !== author.effort ||
      last.mode !== "neon-quota-outage" || last.quota_evidence_sha256 !== registry.quotaEvidence ||
      last.evidence_sha256 !== pin.digest || last.reviewer_model !== undefined ||
      (last.findings !== undefined && (!Array.isArray(last.findings) || last.findings.length))) return false;
  const findings = new Set();
  if (!fixed) return last.kind === "grouped_review" && last.verdict === "RECORDED" &&
    pin.astra === "CLEAR" && verifiedPair(records, last, pin, context, registry.sources, findings);
  if (last.kind !== "builder_correction" || last.verdict !== "BUILDER_FIXED" || pin.astra !== "FINDINGS" ||
      last.reviewed_parent !== pin.reviewed || !Array.isArray(last.rounds) || last.rounds.length !== 3 ||
      new Set(records.map(r => r.value.review_id)).size !== 6) return false;
  let previous;
  for (const [i, step] of last.rounds.entries()) {
    if (step?.round !== i + 1 ||
        !verifiedPair(records.slice(i * 2, i * 2 + 2), step, pin, context, registry.sources, findings)) return false;
    const merge = await get("compare/" + target + "..." + step.head_sha);
    if (merge.merge_base_commit?.sha !== base) return false;
    if (previous) {
      const chain = await get("compare/" + previous + "..." + step.head_sha);
      if (chain.status !== "ahead" || chain.merge_base_commit?.sha !== previous) return false;
    }
    previous = step.head_sha;
  }
  return verifiedCorrection(last, context, findings, get);
}
