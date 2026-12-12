import { run } from "./command.js";

try {
  const result = run(process.argv.slice(2));
  console.log(result.output);
  process.exitCode = result.code;
} catch {
  console.error("Use a verified return ledger, 1–7 weekly slots and an optional changed case ID.");
  process.exitCode = 1;
}
