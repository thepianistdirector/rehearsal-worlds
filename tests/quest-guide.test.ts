import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { expect, it } from "vitest";

const planPath = "tanduna/quarter-1.json";
const guidePath = "docs/quests.md";
const read = (file: string) => readFileSync(file, "utf8");

it.each([
  ["duplicate plan ID", "Duplicate active ID"],
  ["earlier ID collision", "Duplicate active ID"],
  ["reused task ID", "Duplicate task ID"],
  ["obsolete row", "Unexpected guide row"],
  ["repeated row", "Duplicate guide row"],
  ["missing row", "Check brief link"],
  ["misplaced row", "Unexpected guide row"],
  ["bold duplicate", "Unexpected guide row"],
  ["bold obsolete", "Unexpected guide row"],
  ["unrecognized body row", "Unexpected guide row"],
  ["stale link", "Check brief link"],
] as const)("rejects %s without modifying the checkout", (mutation, error) => {
  const cwd = mkdtempSync(join(tmpdir(), "quest-guide-"));
  try {
    for (const path of ["README.md", "AGENTS.md", "BLOCKERS.md", "CONTRIBUTING.md", "PROGRESS.md",
      "LICENSE", "ROADMAP.md", ".github/review-models.json", "tanduna/quests.json", "tanduna/roadmap.json"]) {
      cpSync(path, join(cwd, path));
    }
    const plan = JSON.parse(read(planPath));
    let guide = read(guidePath);
    const row = guide.split("\n").find(line => line.startsWith("| [RW-Q62]"))!;
    switch (mutation) {
      case "duplicate plan ID": plan.quests.push(plan.quests[0]); break;
      case "earlier ID collision": plan.quests[0].id = "RW-Q05"; break;
      case "reused task ID": plan.quests[1].tanduna_task_id = plan.quests[0].tanduna_task_id; break;
      case "obsolete row": guide += row.replace("RW-Q62", "RW-Q01") + "\n"; break;
      case "repeated row": guide += row + "\n"; break;
      case "missing row": guide = guide.replace(row + "\n", ""); break;
      case "misplaced row": guide += "\n" + row + "\n"; break;
      case "bold duplicate":
      case "bold obsolete": {
        const bold = row.replace(/^(\| )(.+?)( \|)/, "$1**$2**$3");
        const extra = mutation === "bold obsolete" ? bold.replace("RW-Q62", "RW-Q01") : bold;
        guide = guide.replace(row, row + "\n" + extra);
        break;
      }
      case "unrecognized body row": guide += "Unlinked brief | None | Test | Exclusion\n"; break;
      case "stale link": guide = guide.replace(row, row.replace("tsk_", "tsk_old")); break;
    }
    mkdirSync(join(cwd, "docs"));
    writeFileSync(join(cwd, guidePath), guide);
    writeFileSync(join(cwd, planPath), JSON.stringify(plan));
    const result = spawnSync(process.execPath, [resolve("scripts/validate-quests.mjs")], { cwd, encoding: "utf8" });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain(error);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});
