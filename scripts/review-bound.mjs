// This module and its model map are loaded from the trusted default-branch checkout.
import { readFileSync } from "node:fs";

const { models } = JSON.parse(readFileSync(new URL("../.github/review-models.json", import.meta.url)));
const family = name => typeof name === "string" && Object.hasOwn(models, name) ? models[name] : undefined;
export const historicalFamily = name => name === "gpt-6.2-astra" ? "openai" : family(name);
const sha = value => typeof value === "string" && /^[a-f0-9]{40}$/.test(value);
const digest = value => typeof value === "string" && /^[a-f0-9]{64}$/.test(value);
const same = (a, b) => a?.model === b?.model && a?.effort === b?.effort;
const marker = "<!-- review-bound v1 -->\n";

function requireThat(condition, reason) {
  if (!condition) throw new Error(reason);
}

function identity(actor) {
  const group = family(actor?.model);
  requireThat(group && ["claude-opus-5-5", "gemini-4-neon", "gpt-6.3-astra"].includes(actor.model) &&
    ["high", "xhigh"].includes(actor.effort), "Model or effort unsupported");
  return group;
}

function read(context, comments) {
  requireThat(Number.isSafeInteger(context.ownerId) && Number.isSafeInteger(context.authorId) &&
    Number.isSafeInteger(context.pr) && context.repository && sha(context.head) && sha(context.base),
    "Missing PR binding");
  const items = [];
  for (const comment of comments) {
    if (comment.user?.type !== "User" || comment.user.id !== context.ownerId ||
        !comment.body?.trimStart().startsWith(marker.trim())) continue;
    requireThat(comment.body.replaceAll("\r\n", "\n").startsWith(marker), "Malformed owner marker");
    let value;
    try { value = JSON.parse(comment.body.replaceAll("\r\n", "\n").slice(marker.length)); }
    catch { throw new Error("Malformed owner receipt"); }
    requireThat(value && typeof value === "object" && Number.isSafeInteger(comment.id), "Invalid receipt");
    requireThat(sha(value.head), "Missing review revision");
    if (value.head !== context.head && (value.base !== context.base || value.authorId !== context.authorId ||
        value.repository !== context.repository || value.pr !== context.pr)) continue;
    requireThat(value.repository === context.repository && value.pr === context.pr &&
      value.base === context.base && value.authorId === context.authorId, "Conflicting receipt scope");
    items.push({ ...value, id: comment.id });
  }
  return items;
}

function planFor(context, items) {
  const current = items.filter(x => x.head === context.head);
  const plans = current.filter(x => x.kind === "author");
  requireThat(plans.length === 1, "Need one current owner author record");
  const plan = plans[0];
  requireThat(["standard", "grouped"].includes(plan.mode) && Array.isArray(plan.reviewers) &&
    plan.reviewers.length === 2, "Invalid review plan");
  requireThat(same(plan.author, context.author) && digest(context.body) && sha(context.target) &&
    current.every(x => x.pr_body_sha256 === context.body && x.target_sha === context.target),
    "Stale declaration, description or target");
  const author = identity(plan.author);
  requireThat(new Set([author, ...plan.reviewers.map(identity)]).size === 3, "Families must be independent");
  if (author === "openai") {
    requireThat(["claude-opus-5-5", "gemini-4-neon"].every(name => plan.reviewers.some(r => r.model === name)),
      "OpenAI work requires Opus and Neon");
  }
  requireThat(current.every(x => same(x.author, plan.author) &&
    ["author", "review", "round", "BUILDER_FIXED"].includes(x.kind)), "Conflicting owner records");
  return { plan, current };
}

function checkRounds(plan, rounds) {
  const findings = new Set();
  const proofs = new Set();
  for (const [index, r] of rounds.entries()) {
    requireThat(r?.kind === "round" && r.round === index + 1 && sha(r.head) &&
      same(plan.author, r.author) && digest(r.evidence), "Missing or invalid prior round");
    requireThat(identity(r.technical) !== identity(plan.author) &&
      r.technical.model === "claude-opus-5-5" &&
      ["APPROVE", "CHANGES", "NEEDS_EVIDENCE"].includes(r.technical.verdict), "Invalid technical verdict");
    requireThat(identity(r.supplementary) === "openai" && r.supplementary.model === "gpt-6.3-astra" &&
      ["CLEAR", "FINDINGS"].includes(r.supplementary.verdict), "Invalid supplementary outcome");
    requireThat(Array.isArray(r.findings) && r.findings.every(f => typeof f === "string" && f.trim()) &&
      (r.findings.length || (r.technical.verdict === "APPROVE" && r.supplementary.verdict === "CLEAR")),
      "Missing findings");
    r.findings.forEach(f => findings.add(f));
    proofs.add(r.evidence);
  }
  requireThat(proofs.size === rounds.length, "Reused round evidence");
  return { findings, proofs };
}

// A verified prefix permits planning the next round only. It cannot satisfy
// reviewLineage or decide, even if someone supplies two premature votes.
export function pendingRounds(context, comments) {
  const items = read(context, comments);
  const { plan, current } = planFor(context, items);
  if (plan.mode !== "grouped") return;
  const rounds = items.filter(x => x.kind === "round");
  if (rounds.length >= 3) return;
  requireThat(!items.some(x => x.kind === "BUILDER_FIXED") &&
    current.every(x => x.kind === "author" || x.kind === "round"), "Unexpected evidence before final round");
  checkRounds(plan, rounds);
  return rounds.map(r => r.head);
}

function grouped(items, current, plan) {
  const fixes = current.filter(x => x.kind === "BUILDER_FIXED");
  requireThat(fixes.length === 1, "Need one correction record");
  const fix = fixes[0];
  requireThat(Array.isArray(fix.roundIds) && fix.roundIds.length === 3 &&
    new Set(fix.roundIds).size === 3, "Need exactly three review rounds");
  requireThat(items.filter(x => x.kind === "round").length === 3, "Unexpected review rounds");
  const rounds = fix.roundIds.map(id => items.find(x => x.id === id));
  const { findings, proofs } = checkRounds(plan, rounds);
  const heads = rounds.map(r => r.head);
  requireThat(heads[2] !== plan.head && rounds[2].findings.length > 0 &&
    typeof fix.correction === "string" && fix.correction.trim() &&
    Array.isArray(fix.findings) && fix.findings.length === findings.size &&
    [...findings].every(f => fix.findings.includes(f)), "Partial correction");
  const { before, after } = fix;
  requireThat(before?.head === heads[2] && after?.head === plan.head &&
    typeof before.command === "string" && before.command.trim() && before.command === after.command &&
    before.result === "FAIL" && after.result === "PASS" && digest(before.evidence) && digest(after.evidence),
    "Need bound failure and passing evidence");
  proofs.add(before.evidence);
  proofs.add(after.evidence);
  requireThat(proofs.size === 5, "Reused round or test evidence");
  return heads;
}

export function reviewLineage(context, comments) {
  const items = read(context, comments);
  const { plan, current } = planFor(context, items);
  if (plan.mode === "grouped") return grouped(items, current, plan);
  requireThat(!items.some(x => x.kind === "BUILDER_FIXED" || x.kind === "round"), "Conflicting route");
  return [];
}

export function preflight(context, comments) {
  try {
    requireThat(context.deployed === true, "No verified live consumer");
    const items = read(context, comments);
    const { plan } = planFor(context, items);
    if (plan.mode === "grouped") requireThat(pendingRounds(context, comments) !== undefined, "Grouped rounds exhausted");
    requireThat(!items.some(x => x.kind === "round" && x.round >= 3), "Final round already recorded");
    return { ok: true };
  } catch (error) { return { ok: false, reason: error.message }; }
}

export function decide(context, comments) {
  try {
    requireThat(context.validate === true, "Current CI validation required");
    const { plan, current } = planFor(context, read(context, comments));
    const heads = reviewLineage(context, comments);
    if (heads.length) requireThat(heads.every((h, i) => context.lineage?.[i] === h), "Unverified review lineage");
    // Builder evidence and a supplementary outcome never count as independent approvals.
    const votes = current.filter(x => x.kind === "review");
    requireThat(votes.length <= 2 && votes.every(v => v.verdict === "APPROVE" && digest(v.evidence) &&
      (v.findings === undefined || (Array.isArray(v.findings) && !v.findings.length)) &&
      plan.reviewers.some(r => same(r, v.reviewer))), "Conflicting or invalid votes");
    requireThat(votes.length === 2, "Need two current independent approvals");
    requireThat(votes[0].id !== votes[1].id && votes[0].evidence !== votes[1].evidence &&
      plan.reviewers.every(r => votes.some(v => same(r, v.reviewer))), "Duplicate approval");
    return { ok: true, route: heads.length ? "BUILDER_FIXED" : "standard" };
  } catch (error) { return { ok: false, reason: error.message }; }
}
