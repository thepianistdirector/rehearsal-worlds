import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { createHash, timingSafeEqual } from "node:crypto";
import type {
  Actor,
  CommandResult,
  ItemCondition,
  RecordedCommand,
  ReplayBundle,
  Role,
  WorldCommand,
} from "../domain/types.js";
import { viewForActor } from "../domain/views.js";
import type { RehearsalWorld } from "../domain/world.js";
import { CUSTOMER_RETURN_WORLD_VERSION } from "../scenarios/customer-return/fixtures.js";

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
    "cache-control": "no-store",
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

const VALID_ROLES = new Set<Role>(["customer", "support_agent", "warehouse_clerk", "supervisor"]);

function asObject(value: unknown, label: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new HttpError(400, "VALIDATION_ERROR", `${label} must be a JSON object.`);
  }
  return value as Record<string, unknown>;
}

/**
 * Single parser for every world command. HTTP routes and replay bundles both go
 * through it, so a replayed command can never carry a shape the live API rejects.
 */
export function parseWorldCommand(raw: unknown): WorldCommand {
  const body = asObject(raw, "command");
  const type = requireString(body, "type");
  switch (type) {
    case "support.add_note":
      return {
        type,
        ticketId: requireString(body, "ticketId"),
        body: requireString(body, "body"),
        internal: requireBoolean(body, "internal"),
      };
    case "support.escalate_ticket":
      return { type, ticketId: requireString(body, "ticketId"), reason: requireString(body, "reason") };
    case "support.record_supervisor_decision":
      return {
        type,
        ticketId: requireString(body, "ticketId"),
        approved: requireBoolean(body, "approved"),
        refundCents: requireInteger(body, "refundCents"),
        reason: requireString(body, "reason"),
      };
    case "support.resolve_ticket": {
      const outcome = requireString(body, "outcome");
      if (outcome !== "approved" && outcome !== "denied") {
        throw new HttpError(400, "VALIDATION_ERROR", "Field 'outcome' must be 'approved' or 'denied'.");
      }
      return { type, ticketId: requireString(body, "ticketId"), outcome, note: requireString(body, "note") };
    }
    case "orders.authorize_return":
      return {
        type,
        orderId: requireString(body, "orderId"),
        sku: requireString(body, "sku"),
        condition: requireCondition(body, "condition"),
      };
    case "orders.deny_return":
      return { type, orderId: requireString(body, "orderId"), reason: requireString(body, "reason") };
    case "inventory.receive_return":
      return {
        type,
        returnId: requireString(body, "returnId"),
        inspectedCondition: requireCondition(body, "inspectedCondition"),
      };
    case "orders.issue_refund":
      return {
        type,
        orderId: requireString(body, "orderId"),
        returnId: requireString(body, "returnId"),
        amountCents: requireInteger(body, "amountCents"),
      };
    default:
      throw new HttpError(400, "VALIDATION_ERROR", `Unknown command type '${type}'.`);
  }
}

function parseSeedAndVersion(body: Record<string, unknown>): { seed: string; worldVersion: string } {
  const seed = requireString(body, "seed");
  const worldVersion = requireString(body, "worldVersion");
  if (worldVersion !== CUSTOMER_RETURN_WORLD_VERSION) {
    throw new HttpError(
      400,
      "UNSUPPORTED_WORLD_VERSION",
      `Unsupported worldVersion '${worldVersion}' (expected '${CUSTOMER_RETURN_WORLD_VERSION}').`,
    );
  }
  return { seed, worldVersion };
}

/** Validates an untrusted replay bundle fully before any world state is touched. */
export function parseReplayBundle(raw: unknown): ReplayBundle {
  const body = asObject(raw, "replay bundle");
  const { seed, worldVersion } = parseSeedAndVersion(body);
  if (!Array.isArray(body.commands)) {
    throw new HttpError(400, "VALIDATION_ERROR", "Field 'commands' must be an array.");
  }
  const commands: RecordedCommand[] = body.commands.map((entryRaw, index) => {
    const entry = asObject(entryRaw, `commands[${index}]`);
    const actorRaw = asObject(entry.actor, `commands[${index}].actor`);
    const role = requireString(actorRaw, "role") as Role;
    if (!VALID_ROLES.has(role)) {
      throw new HttpError(400, "VALIDATION_ERROR", `commands[${index}].actor.role is not a known role.`);
    }
    if (typeof actorRaw.name !== "string") {
      throw new HttpError(400, "VALIDATION_ERROR", `commands[${index}].actor.name must be a string.`);
    }
    const actor: Actor = { id: requireString(actorRaw, "id"), role, name: actorRaw.name };
    return { actor, command: parseWorldCommand(entry.command) };
  });
  return { seed, worldVersion, commands };
}

function decodePathId(raw: string): string {
  try {
    return decodeURIComponent(raw);
  } catch {
    throw new HttpError(400, "VALIDATION_ERROR", "Path id has malformed percent-encoding.");
  }
}

function digest(value: string): Buffer {
  return createHash("sha256").update(value, "utf8").digest();
}

/**
 * Operator routes reveal or replace the complete run. A simulated actor alone
 * must never be able to read the seed or erase its own failures.
 */
function requireHarness(req: IncomingMessage, harnessToken: string | undefined): void {
  if (!harnessToken) {
    throw new HttpError(403, "HARNESS_DISABLED", "Operator routes require a configured harness token.");
  }
  const raw = req.headers["x-harness-token"];
  const presented = Array.isArray(raw) ? raw[0] : raw;
  if (!presented) {
    throw new HttpError(401, "UNAUTHORIZED", "Missing x-harness-token header.");
  }
  if (!timingSafeEqual(digest(presented), digest(harnessToken))) {
    throw new HttpError(403, "FORBIDDEN", "Invalid harness token.");
  }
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

export interface RehearsalServerOptions {
  /** Secret required in x-harness-token for world reads, reset and replay. Without it those routes are disabled. */
  harnessToken?: string;
}

export function createRehearsalServer(
  world: RehearsalWorld,
  options: RehearsalServerOptions = {},
): RehearsalServerBuilder {
  const harnessToken = options.harnessToken && options.harnessToken.length > 0 ? options.harnessToken : undefined;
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
        });
        return;
      }

      if (method === "GET" && pathname === "/api/world/state") {
        requireHarness(req, harnessToken);
        sendJson(res, 200, world.snapshot());
        return;
      }

      if (method === "GET" && pathname === "/api/world/events") {
        requireHarness(req, harnessToken);
        sendJson(res, 200, {
          events: world.events(),
          replayBundle: world.replayBundle(),
        });
        return;
      }

      if (method === "POST" && pathname === "/api/world/reset") {
        requireHarness(req, harnessToken);
        const { seed, worldVersion } = parseSeedAndVersion(await readJsonBody(req));
        sendJson(res, 200, world.reset(seed, worldVersion));
        return;
      }

      if (method === "POST" && pathname === "/api/world/replay") {
        requireHarness(req, harnessToken);
        const bundle = parseReplayBundle(await readJsonBody(req));
        sendJson(res, 200, world.replay(bundle));
        return;
      }

      if (method === "GET" && ["/api/support/tickets", "/api/orders", "/api/inventory"].includes(pathname)) {
        const actor = resolveActor(req, world);
        const view = viewForActor(world.snapshot(), actor);
        if (pathname === "/api/support/tickets") {
          sendJson(res, 200, { tickets: view.tickets });
        } else if (pathname === "/api/orders") {
          sendJson(res, 200, { orders: view.orders, returns: view.returns, refunds: view.refunds });
        } else {
          sendJson(res, 200, { inventory: view.inventory });
        }
        return;
      }

      if (method === "POST") {
        const ticketMatch = /^\/api\/support\/tickets\/([^/]+)\/(notes|escalate|supervisor-decision|resolve)$/.exec(
          pathname,
        );
        if (ticketMatch) {
          const actor = resolveActor(req, world);
          const ticketId = decodePathId(ticketMatch[1]!);
          const action = ticketMatch[2]!;
          const body = await readJsonBody(req);

          const typeByAction: Record<string, WorldCommand["type"]> = {
            notes: "support.add_note",
            escalate: "support.escalate_ticket",
            "supervisor-decision": "support.record_supervisor_decision",
            resolve: "support.resolve_ticket",
          };
          const command = parseWorldCommand({ ...body, type: typeByAction[action], ticketId });
          sendCommandResult(res, world.applyCommand(actor, command));
          return;
        }

        const orderMatch = /^\/api\/orders\/([^/]+)\/(authorize-return|deny-return|refund)$/.exec(pathname);
        if (orderMatch) {
          const actor = resolveActor(req, world);
          const orderId = decodePathId(orderMatch[1]!);
          const action = orderMatch[2]!;
          const body = await readJsonBody(req);

          const typeByAction: Record<string, WorldCommand["type"]> = {
            "authorize-return": "orders.authorize_return",
            "deny-return": "orders.deny_return",
            refund: "orders.issue_refund",
          };
          const command = parseWorldCommand({ ...body, type: typeByAction[action], orderId });
          sendCommandResult(res, world.applyCommand(actor, command));
          return;
        }

        if (pathname === "/api/inventory/receive-return") {
          const actor = resolveActor(req, world);
          const body = await readJsonBody(req);
          const command = parseWorldCommand({ ...body, type: "inventory.receive_return" });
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
