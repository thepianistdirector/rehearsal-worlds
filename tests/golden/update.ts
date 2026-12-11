import { writeFileSync } from "node:fs";
import { goldenRun, goldenPath } from "../support/golden.js";

writeFileSync(goldenPath, JSON.stringify(goldenRun(), null, 2) + "\n");
