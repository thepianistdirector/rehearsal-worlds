import { readFileSync } from "node:fs";
import { render } from "./report.js";

try {
  const [ledger, correction, ...extra] = process.argv.slice(2);
  if (!ledger || extra.length) throw new Error();
  const read = (file: string) => JSON.parse(readFileSync(file, "utf8"));
  process.stdout.write(render(read(ledger), correction ? read(correction) : undefined));
} catch {
  console.error("Check the ledger.v1 file, optional matching branch, and repository working directory.");
  process.exitCode = 1;
}
