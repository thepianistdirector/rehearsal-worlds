import { compareDockShift, renderReview } from "./shift.js";
import { referenceTrace, traceNames } from "../traces/returns.js";
import { evaluate } from "./index.js";

const [name, seed = "dock-shift"] = process.argv.slice(2);
const trace = traceNames.find(t => t === name);
if ((name === "compare" || name === "review") && seed.trim() && process.argv.length <= 4) {
  const shift = compareDockShift(seed);
  console.log(name === "review" ? renderReview(shift) : JSON.stringify(shift, null, 2));
  if (shift.policies.some(p => !p.replayed || !p.reset)) process.exitCode = 1;
} else if (!trace || !seed.trim() || process.argv.length > 4) {
  console.error(`Usage: node dist/evaluator/cli.js <review|compare|${traceNames.join("|")}> [seed]`);
  process.exitCode = 2;
} else {
  const world = referenceTrace(trace, seed);
  const state = world.snapshot();
  const report = evaluate(state, world.events());
  console.log(JSON.stringify({ trace, seed, worldVersion: state.worldVersion, ...report }, null, 2));
  process.exitCode = report.verdict === "pass" ? 0 : 1;
}
