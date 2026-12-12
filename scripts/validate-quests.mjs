#!/usr/bin/env node
import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";

const root = process.cwd();
const errors = [];

const requiredFiles = [
  "README.md",
  "ROADMAP.md",
  "AGENTS.md",
  "CONTRIBUTING.md",
  "PROGRESS.md",
  "BLOCKERS.md",
  "LICENSE",
  "tanduna/quests.json",
  ".github/review-models.json",
];

for (const rel of requiredFiles) {
  const full = resolve(root, rel);
  if (!existsSync(full)) {
    errors.push(`Missing required file: ${rel}`);
    continue;
  }
  const content = readFileSync(full, "utf8");
  if (content.trim().length === 0) {
    errors.push(`Required file is empty: ${rel}`);
  }
}

const licensePath = resolve(root, "LICENSE");
if (existsSync(licensePath)) {
  const license = readFileSync(licensePath, "utf8");
  if (!license.includes("GNU AFFERO GENERAL PUBLIC LICENSE") || !license.includes("Version 3, 19 November 2007")) {
    errors.push("LICENSE must contain the verbatim GNU AGPL-3.0 header.");
  }
}

const questsPath = resolve(root, "tanduna/quests.json");
if (existsSync(questsPath)) {
  let parsed;
  try {
    parsed = JSON.parse(readFileSync(questsPath, "utf8"));
  } catch (err) {
    errors.push(`tanduna/quests.json is not valid JSON: ${err.message}`);
  }

  if (parsed) {
    if (!parsed.project || parsed.project.slug !== "rehearsal-worlds" || parsed.project.license !== "AGPL-3.0") {
      errors.push("tanduna/quests.json project metadata must specify slug='rehearsal-worlds' and license='AGPL-3.0'.");
    }

    const quests = parsed.quests;
    if (!Array.isArray(quests) || quests.length < 6 || quests.length > 12) {
      errors.push(`tanduna/quests.json must contain between 6 and 12 quests (found ${Array.isArray(quests) ? quests.length : "non-array"}).`);
    } else {
      const validDifficulties = new Set(["easy", "medium", "hard"]);
      const ids = new Set();

      for (const [idx, q] of quests.entries()) {
        if (!q || typeof q !== "object" || Array.isArray(q)) {
          errors.push(`quests[${idx}] must be a non-null object.`);
          continue;
        }
        const label = `quests[${idx}] (${q.id ?? "unknown"})`;
        const requiredStrings = ["id", "title", "milestone", "difficulty", "objective", "test_command", "expected_deliverable"];
        for (const field of requiredStrings) {
          if (typeof q[field] !== "string" || q[field].trim().length === 0) {
            errors.push(`${label} missing non-empty string field '${field}'.`);
          }
        }
        if (typeof q.id === "string") {
          if (ids.has(q.id)) {
            errors.push(`Duplicate quest id: ${q.id}`);
          }
          ids.add(q.id);
        }
        if (!validDifficulties.has(q.difficulty)) {
          errors.push(`${label} has invalid difficulty '${q.difficulty}' (expected easy|medium|hard).`);
        }
        if (!Array.isArray(q.acceptance_criteria) || q.acceptance_criteria.length === 0 || q.acceptance_criteria.some((c) => typeof c !== "string" || c.trim().length === 0)) {
          errors.push(`${label} must have a non-empty array of acceptance_criteria strings.`);
        }
        if (!Array.isArray(q.scope_paths) || q.scope_paths.length === 0 || q.scope_paths.some((p) => typeof p !== "string" || p.trim().length === 0)) {
          errors.push(`${label} must have a non-empty array of scope_paths strings.`);
        }
        if (!Array.isArray(q.depends_on) || q.depends_on.some((d) => typeof d !== "string" || d.trim().length === 0)) {
          errors.push(`${label} must have a depends_on array of strings.`);
        }
        if (typeof q.good_first_issue !== "boolean") {
          errors.push(`${label} must have boolean field 'good_first_issue'.`);
        } else if (q.good_first_issue && Array.isArray(q.depends_on) && q.depends_on.length > 0) {
          errors.push(`${label} marked good_first_issue=true must not have unmet depends_on (${q.depends_on.join(", ")}).`);
        }
      }

      const validObjects = quests.filter((q) => q && typeof q === "object" && !Array.isArray(q) && typeof q.id === "string");
      const byId = new Map(validObjects.map((q) => [q.id, q]));
      for (const q of validObjects) {
        if (!Array.isArray(q.depends_on)) continue;
        for (const dep of q.depends_on) {
          if (!byId.has(dep)) {
            errors.push(`Quest ${q.id} depends on unknown quest id '${dep}'.`);
          }
        }
      }

      const visiting = new Set();
      const visited = new Set();
      function checkCycle(id) {
        if (visiting.has(id)) {
          errors.push(`Dependency cycle detected involving quest '${id}'.`);
          return;
        }
        if (visited.has(id)) return;
        visiting.add(id);
        const q = byId.get(id);
        for (const dep of q?.depends_on ?? []) {
          if (byId.has(dep)) checkCycle(dep);
        }
        visiting.delete(id);
        visited.add(id);
      }
      for (const id of ids) {
        checkCycle(id);
      }
    }
  }
}

if (errors.length > 0) {
  console.error("Quest and repository contract validation FAILED:");
  for (const err of errors) {
    console.error(`  - ${err}`);
  }
  process.exit(1);
}

const quests = JSON.parse(readFileSync(questsPath, "utf8")).quests;
const gfiCount = quests.filter((q) => q.good_first_issue).length;
console.log(`OK: validated ${requiredFiles.length} required files and ${quests.length} quests (${gfiCount} good first issues).`);

// Validate the current guide separately from the founding issue catalog.
const plan = JSON.parse(readFileSync("tanduna/quarter-1.json", "utf8"));
const guide = readFileSync("docs/quests.md", "utf8");
const active = new Map();
const taskIds = new Set();
function register(id, quest) {
  if (active.has(id)) throw new Error(`Duplicate active ID: ${id}`);
  const task = quest.tanduna_task_id;
  if (!/^tsk_[a-z0-9]+$/.test(task)) throw new Error(`Missing or invalid task ID for ${id}`);
  if (taskIds.has(task)) throw new Error(`Duplicate task ID: ${task}`);
  taskIds.add(task);
  active.set(id, quest);
}
for (const q of plan.quests) register(q.id, q);
for (const [id, q] of Object.entries(plan.open_from_earlier_plans)) register(id, q);

const rows = new Map();
// Inspect every body row, including rows whose link has extra Markdown formatting.
const lines = guide.split(/\r?\n/);
const heading = "| Brief | Requires | First failing case and proof | Leave out |";
let tables = 0;
for (let i = 0; i < lines.length; i++) {
  if (lines[i] !== heading) {
    if (/^\s*\|\s*\[RW-Q/.test(lines[i])) throw new Error(`Unexpected guide row: ${lines[i]}`);
    continue;
  }
  tables++;
  if (lines[++i] !== "| --- | --- | --- | --- |") throw new Error("Invalid brief table header");
  while (lines[++i]?.trim()) {
    const line = lines[i];
    const id = line.match(/^\| \[(RW-Q\d+)\]\(/)?.[1];
    const cells = line.split("|");
    if (!active.has(id) || cells.length !== 6 || cells[5] || cells.slice(1, 5).some(cell => !cell.trim())) {
      throw new Error(`Unexpected guide row: ${line}`);
    }
    if (rows.has(id)) throw new Error(`Duplicate guide row: ${id}`);
    rows.set(id, line);
  }
}
if (tables !== 6) throw new Error(`Expected six brief tables, found ${tables}`);
const seen = new Set();
const visiting = new Set();
function checkBrief(id) {
  if (visiting.has(id)) throw new Error(`Circular prerequisite at ${id}`);
  if (seen.has(id)) return;
  const q = active.get(id);
  if (!q) throw new Error(`Missing active prerequisite ${id}`);
  visiting.add(id);
  // Dependencies on the older publication are absent from its short summary.
  const earlier = { "RW-Q26": ["RW-Q09"], "RW-Q27": ["RW-Q09", "RW-Q15"] };
  const deps = q.depends_on ? [...q.depends_on, ...q.builds_on_published] : earlier[id] ?? [];
  const link = `[${id}](https://tanduna.com/projects/rehearsal-worlds/quests/${q.tanduna_task_id})`;
  const row = rows.get(id);
  const expected = deps.map(key => key.slice(4)).join(", ") || "None";
  if (!row?.startsWith(`| ${link} `) || row.split("|")[2]?.trim() !== expected) {
    throw new Error(`Check brief link and prerequisites for ${id} (expected ${expected})`);
  }
  deps.forEach(checkBrief);
  visiting.delete(id);
  seen.add(id);
}
for (const id of active.keys()) checkBrief(id);
const roadmap = JSON.parse(readFileSync("tanduna/roadmap.json", "utf8"));
const prose = readFileSync("ROADMAP.md", "utf8");
for (const item of [...roadmap.horizons, ...roadmap.quarters]) {
  for (const text of [item.label, item.theme ?? roadmap.vision, item.summary, ...item.goals]) {
    if (!prose.includes(text)) throw new Error(`Roadmap text missing for ${item.label}: ${text}`);
  }
}
console.log(`OK: ${seen.size} active briefs, their prerequisites and roadmap text.`);
