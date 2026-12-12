import { readFileSync } from "node:fs";
import { operator } from "./operator.js";

const args = process.argv.slice(2);
try {
  const input = ["preview", "accept", "verify"].includes(args[0] ?? "") ? readFileSync(0, "utf8") : "";
  console.log(operator(args, input));
} catch (error) {
  console.error(error instanceof Error ? error.message : "INVALID_REQUEST");
  process.exitCode = 1;
}
