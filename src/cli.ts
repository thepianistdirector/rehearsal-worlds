import { randomBytes } from "node:crypto";
import { createCustomerReturnWorld } from "./index.js";
import { createRehearsalServer } from "./server/http.js";

function parseArgs(argv: string[]): { port: number; seed: string; host: string } {
  let port = 3000;
  let seed = "demo-seed";
  let host = "127.0.0.1";

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    const next = argv[i + 1];
    if (arg === "--port" && next) {
      const parsed = Number.parseInt(next, 10);
      if (Number.isInteger(parsed) && parsed >= 0 && parsed <= 65535) {
        port = parsed;
      }
      i += 1;
    } else if (arg === "--seed" && next) {
      seed = next;
      i += 1;
    } else if (arg === "--host" && next) {
      host = next;
      i += 1;
    }
  }

  return { port, seed, host };
}

async function main(): Promise<void> {
  const { port, seed, host } = parseArgs(process.argv.slice(2));
  const world = createCustomerReturnWorld(seed);
  const harnessToken = process.env.REHEARSAL_HARNESS_TOKEN || randomBytes(24).toString("hex");
  const running = await createRehearsalServer(world, { harnessToken }).listen(port, host);
  console.log(`Rehearsal Worlds API listening on ${running.url} (scenario=customer-return, seed=${seed})`);
  if (!process.env.REHEARSAL_HARNESS_TOKEN) {
    // Local, synthetic-only harness secret: printed so the operator (not the agent) can reset/replay.
    console.log(`Harness token for reset/replay (x-harness-token): ${harnessToken}`);
  }

  const shutdown = () => {
    void running.close().then(() => process.exit(0));
  };
  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
}

void main();
