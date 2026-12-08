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
  const running = await createRehearsalServer(world).listen(port, host);
  console.log(`Rehearsal Worlds API listening on ${running.url} (scenario=customer-return, seed=${seed})`);

  const shutdown = () => {
    void running.close().then(() => process.exit(0));
  };
  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
}

void main();
