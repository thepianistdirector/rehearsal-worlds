import { readFileSync } from "node:fs";
import { operator } from "./operator.js";

const args = process.argv.slice(2);
try {
  const proposal = ["preview", "accept"].includes(args[0] ?? "") ? readFileSync(0, "utf8") : "";
  console.log(operator(args, proposal));
} catch (error) {
  console.error(error instanceof Error ? error.message : "INVALID_REQUEST");
  process.exitCode = 1;
}
