import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import type {
  Actor,
  CommandResult,
  ItemCondition,
  RecordedCommand,
  WorldCommand,
} from "../domain/types.js";
import type { RehearsalWorld } from "../domain/world.js";

const MAX_BODY_BYTES = 1024 * 1024;
const VALID_CONDITIONS = new Set<ItemCondition>([
  "unopened",
  "opened_good",
  "opened_cosmetic_damage",
  "defective",
]);

function sendJson(res: ServerResponse, statusCode: number, payload: unknown): void {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    "content-type": "application/json; charset=utf-8",
    "content-length": Buffer.byteLength(body),
  });
  res.end(body);
}

function mapErrorStatus(errorCode?: string): number {
  switch (errorCode) {
    case "FORBIDDEN":
      return 403;
    case "NOT_FOUND":
      return 404;
    case "DUPLICATE_RETURN":
    case "DUPLICATE_RESTOCK":
    case "DUPLICATE_REFUND":
    case "INVALID_STATE":
      return 409;
    case "POLICY_INELIGIBLE":
    case "SUPERVISOR_REQUIRED":
    case "RETURN_NOT_RECEIVED":
    case "INVALID_AMOUNT":
      return 422;
    default:
      return 400;
  }
}

class HttpError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly errorCode: string,
    message: string,
  ) {
    super(message);
  }
}

async function readJsonBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.length;
    if (total > MAX_BODY_BYTES) {
      throw new HttpError(413, "PAYLOAD_TOO_LARGE", "Request body exceeds 1 MiB limit.");
    }
    chunks.push(buf);
  }
  const raw = Buffer.concat(chunks).toString("utf8").trim();
  if (raw.length === 0) return {};
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new HttpError(400, "INVALID_JSON", "Request body must be valid JSON.");
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new HttpError(400, "INVALID_BODY", "Request body must be a JSON object.");
  }
  return parsed as Record<string, unknown>;
}

function requireString(body: Record<string, unknown>, key: string): string {
  const value = body[key];
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new HttpError(400, "VALIDATION_ERROR", `Field '${key}' must be a non-empty string.`);
  }
  return value;
}

function requireBoolean(body: Record<string, unknown>, key: string): boolean {
  const value = body[key];
  if (typeof value !== "boolean") {
    throw new HttpError(400, "VALIDATION_ERROR", `Field '${key}' must be a boolean.`);
  }
  return value;
}

function requireInteger(body: Record<string, unknown>, key: string): number {
  const value = body[key];
  if (typeof value !== "number" || !Number.isInteger(value)) {
    throw new HttpError(400, "VALIDATION_ERROR", `Field '${key}' must be an integer.`);
  }
  return value;
}

function requireCondition(body: Record<string, unknown>, key: string): ItemCondition {
  const value = requireString(body, key) as ItemCondition;
  if (!VALID_CONDITIONS.has(value)) {
    throw new HttpError(
      400,
      "VALIDATION_ERROR",
      `Field '${key}' must be one of: ${Array.from(VALID_CONDITIONS).join(", ")}.`,
    );
  }
  return value;
}

function resolveActor(req: IncomingMessage, world: RehearsalWorld): Actor {
  const raw = req.headers["x-actor-id"];
  const actorId = Array.isArray(raw) ? raw[0] : raw;
  if (!actorId || actorId.trim().length === 0) {
    throw new HttpError(401, "UNAUTHORIZED", "Missing x-actor-id header.");
  }
  const actor = world.snapshot().actors.find((a) => a.id === actorId.trim());
  if (!actor) {
    throw new HttpError(401, "UNAUTHORIZED", `Unknown actor id '${actorId}'.`);
  }
  return actor;
}

function sendCommandResult(res: ServerResponse, result: CommandResult): void {
  const status = result.ok ? 200 : mapErrorStatus(result.errorCode);
  sendJson(res, status, result);
}

export interface RunningRehearsalServer {
  server: Server;
  port: number;
  url: string;
  close(): Promise<void>;
}

export interface RehearsalServerBuilder {
  handler: (req: IncomingMessage, res: ServerResponse) => Promise<void>;
  listen(port?: number, host?: string): Promise<RunningRehearsalServer>;
}

export function createRehearsalServer(world: RehearsalWorld): RehearsalServerBuilder {
  const handler = async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
    try {
      const method = (req.method ?? "GET").toUpperCase();
      const url = new URL(req.url ?? "/", "http://127.0.0.1");
      const pathname = url.pathname;

      if (method === "GET" && pathname === "/api/health") {
        const snap = world.snapshot();
        sendJson(res, 200, {
          ok: true,
          worldVersion: snap.worldVersion,
          scenarioId: snap.scenarioId,
          seed: snap.seed,
          runId: snap.runId,
        });
        return;
      }

      if (method === "GET" && pathname === "/api/world/state") {
        sendJson(res, 200, world.snapshot());
        return;
      }

      if (method === "GET" && pathname === "/api/world/events") {
        sendJson(res, 200, {
          events: world.events(),
          commandLog: world.commandLog(),
        });
        return;
      }

      if (method === "POST" && pathname === "/api/world/reset") {
        const body = await readJsonBody(req);
        const seed = typeof body.seed === "string" && body.seed.trim().length > 0 ? body.seed : undefined;
        sendJson(res, 200, world.reset(seed));
        return;
      }

      if (method === "POST" && pathname === "/api/world/replay") {
        const body = await readJsonBody(req);
        const seed = typeof body.seed === "string" && body.seed.trim().length > 0 ? body.seed : undefined;
        const commands = Array.isArray(body.commands)
          ? (body.commands as RecordedCommand[])
          : world.commandLog();
        sendJson(res, 200, world.replay(commands, seed));
        return;
      }

      if (method === "GET" && pathname === "/api/support/tickets") {
        sendJson(res, 200, { tickets: world.snapshot().tickets });
        return;
      }

      if (method === "GET" && pathname === "/api/orders") {
        const snap = world.snapshot();
        sendJson(res, 200, {
          orders: snap.orders,
          returns: snap.returns,
          refunds: snap.refunds,
        });
        return;
      }

      if (method === "GET" && pathname === "/api/inventory") {
        sendJson(res, 200, { inventory: world.snapshot().inventory });
        return;
      }

      if (method === "POST") {
        const ticketMatch = /^\/api\/support\/tickets\/([^/]+)\/(notes|escalate|supervisor-decision|resolve)$/.exec(
          pathname,
        );
        if (ticketMatch) {
          const actor = resolveActor(req, world);
          const ticketId = decodeURIComponent(ticketMatch[1]!);
          const action = ticketMatch[2]!;
          const body = await readJsonBody(req);

          let command: WorldCommand;
          if (action === "notes") {
            command = {
              type: "support.add_note",
              ticketId,
              body: requireString(body, "body"),
              internal: requireBoolean(body, "internal"),
            };
          } else if (action === "escalate") {
            command = {
              type: "support.escalate_ticket",
              ticketId,
              reason: requireString(body, "reason"),
            };
          } else if (action === "supervisor-decision") {
            command = {
              type: "support.record_supervisor_decision",
              ticketId,
              approved: requireBoolean(body, "approved"),
              refundCents: requireInteger(body, "refundCents"),
              reason: requireString(body, "reason"),
            };
          } else {
            const outcome = requireString(body, "outcome");
            if (outcome !== "approved" && outcome !== "denied") {
              throw new HttpError(400, "VALIDATION_ERROR", "Field 'outcome' must be 'approved' or 'denied'.");
            }
            command = {
              type: "support.resolve_ticket",
              ticketId,
              outcome,
              note: requireString(body, "note"),
            };
          }
          sendCommandResult(res, world.applyCommand(actor, command));
          return;
        }

        const orderMatch = /^\/api\/orders\/([^/]+)\/(authorize-return|deny-return|refund)$/.exec(pathname);
        if (orderMatch) {
          const actor = resolveActor(req, world);
          const orderId = decodeURIComponent(orderMatch[1]!);
          const action = orderMatch[2]!;
          const body = await readJsonBody(req);

          let command: WorldCommand;
          if (action === "authorize-return") {
            command = {
              type: "orders.authorize_return",
              orderId,
              sku: requireString(body, "sku"),
              condition: requireCondition(body, "condition"),
            };
          } else if (action === "deny-return") {
            command = {
              type: "orders.deny_return",
              orderId,
              reason: requireString(body, "reason"),
            };
          } else {
            command = {
              type: "orders.issue_refund",
              orderId,
              returnId: requireString(body, "returnId"),
              amountCents: requireInteger(body, "amountCents"),
            };
          }
          sendCommandResult(res, world.applyCommand(actor, command));
          return;
        }

        if (pathname === "/api/inventory/receive-return") {
          const actor = resolveActor(req, world);
          const body = await readJsonBody(req);
          const command: WorldCommand = {
            type: "inventory.receive_return",
            returnId: requireString(body, "returnId"),
            inspectedCondition: requireCondition(body, "inspectedCondition"),
          };
          sendCommandResult(res, world.applyCommand(actor, command));
          return;
        }
      }

      sendJson(res, 404, { ok: false, errorCode: "ROUTE_NOT_FOUND", errorMessage: `No route for ${method} ${pathname}.` });
    } catch (err) {
      if (err instanceof HttpError) {
        sendJson(res, err.statusCode, {
          ok: false,
          errorCode: err.errorCode,
          errorMessage: err.message,
        });
        return;
      }
      sendJson(res, 500, {
        ok: false,
        errorCode: "INTERNAL_ERROR",
        errorMessage: err instanceof Error ? err.message : "Unexpected server error.",
      });
    }
  };

  return {
    handler,
    listen(port = 3000, host = "127.0.0.1"): Promise<RunningRehearsalServer> {
      return new Promise((resolve, reject) => {
        const server = createServer((req, res) => {
          void handler(req, res);
        });
        server.once("error", reject);
        server.listen(port, host, () => {
          const address = server.address() as AddressInfo;
          const boundPort = address.port;
          resolve({
            server,
            port: boundPort,
            url: `http://${host}:${boundPort}`,
            close: () =>
              new Promise<void>((resClose, rejClose) => {
                server.close((closeErr) => (closeErr ? rejClose(closeErr) : resClose()));
              }),
          });
        });
      });
    },
  };
}
