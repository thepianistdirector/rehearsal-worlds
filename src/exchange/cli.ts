import { readFileSync } from "node:fs";
import { createInterface } from "node:readline";
import { exportCase, openCase } from "./case.js";
import { api, protocol } from "./transport.js";

function main() {
  const [command, file, option, ...extra] = process.argv.slice(2);
  if (!file || extra.length) throw new Error("INVALID_ARGUMENTS");
  const input: unknown = JSON.parse(readFileSync(file, "utf8"));
  if (command === "export" && option) return exportCase(input, option);
  const session = openCase(input);
  if (command === "http") {
    const port = Number(option ?? 0);
    if (!Number.isInteger(port) || port < 0 || port > 65535) throw new Error("INVALID_PORT");
    const server = api(session);
    server.on("error", () => { console.error("SERVER_ERROR"); process.exitCode = 1; });
    server.listen(port, "127.0.0.1", () => {
      const address = server.address();
      if (address && typeof address !== "string") console.log("http://127.0.0.1:" + address.port);
    });
    return;
  }
  if (command === "mcp" && !option) {
    const handle = protocol(session);
    createInterface({ input: process.stdin, crlfDelay: Infinity }).on("line", line => {
      try {
        const response = handle(JSON.parse(line));
        if (response) console.log(JSON.stringify(response));
      } catch {
        console.log(JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }));
      }
    });
    return;
  }
  if (command === "preview" && option) {
    console.log(JSON.stringify(session.call("proposal.preview", JSON.parse(readFileSync(option, "utf8")))));
    return;
  }
  if (command === "suggest" && !option) {
    console.log(JSON.stringify(session.suggest(), null, 2));
    return;
  }
  throw new Error("INVALID_ARGUMENTS");
}

try { main(); } catch (error) {
  console.error(error instanceof Error && error.message === "STALE_PROPOSAL" ? "STALE_PROPOSAL" :
    "Check the command and decision file. Export needs a new directory.");
  process.exitCode = 1;
}
