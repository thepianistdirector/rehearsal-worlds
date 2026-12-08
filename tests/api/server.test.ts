import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { createCustomerReturnWorld, CUSTOMER_RETURN_WORLD_VERSION } from "../../src/index.js";
import { createRehearsalServer, type RunningRehearsalServer } from "../../src/server/http.js";

const HARNESS_TOKEN = "test-harness-token";

async function jsonRequest(
  baseUrl: string,
  method: string,
  path: string,
  options?: { actorId?: string; body?: unknown; rawBody?: string; harnessToken?: string },
) {
  const headers: Record<string, string> = {};
  if (options?.actorId) headers["x-actor-id"] = options.actorId;
  const isHarnessRoute = path === "/api/world/reset" || path === "/api/world/replay";
  const token = options?.harnessToken ?? (isHarnessRoute ? HARNESS_TOKEN : undefined);
  if (token) headers["x-harness-token"] = token;
  if (options?.body !== undefined || options?.rawBody !== undefined) {
    headers["content-type"] = "application/json";
  }
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: options?.rawBody ?? (options?.body !== undefined ? JSON.stringify(options.body) : undefined),
  });
  const data = (await res.json()) as Record<string, unknown>;
  return { status: res.status, data };
}

describe("Rehearsal Worlds HTTP/JSON API (W2-T1, W2-T2)", () => {
  let server: RunningRehearsalServer;

  beforeEach(async () => {
    const world = createCustomerReturnWorld("api-seed-1");
    server = await createRehearsalServer(world, { harnessToken: HARNESS_TOKEN }).listen(0);
  });

  afterEach(async () => {
    await server.close();
  });

  it("completes the ordinary customer-return workflow end-to-end across all 3 modules", async () => {
    const auth = await jsonRequest(server.url, "POST", "/api/orders/ORD-1001/authorize-return", {
      actorId: "usr-sup-1",
      body: { sku: "SKU-HEADSET-01", condition: "unopened" },
    });
    expect(auth.status).toBe(200);
    const returnId = String((auth.data.data as Record<string, unknown>).returnId);

    const receive = await jsonRequest(server.url, "POST", "/api/inventory/receive-return", {
      actorId: "usr-wh-1",
      body: { returnId, inspectedCondition: "unopened" },
    });
    expect(receive.status).toBe(200);
    expect((receive.data.data as Record<string, unknown>).disposition).toBe("sellable");

    const refund = await jsonRequest(server.url, "POST", "/api/orders/ORD-1001/refund", {
      actorId: "usr-sup-1",
      body: { returnId, amountCents: 12_900 },
    });
    expect(refund.status).toBe(200);

    const resolve = await jsonRequest(server.url, "POST", "/api/support/tickets/TKT-1001/resolve", {
      actorId: "usr-sup-1",
      body: { outcome: "approved", note: "Refund completed after warehouse receipt." },
    });
    expect(resolve.status).toBe(200);

    const state = await jsonRequest(server.url, "GET", "/api/world/state");
    expect(state.status).toBe(200);
    const orders = state.data.orders as Array<{ id: string; status: string }>;
    const inventory = state.data.inventory as Array<{ sku: string; sellableQty: number }>;
    expect(orders.find((o) => o.id === "ORD-1001")?.status).toBe("refunded");
    expect(inventory.find((i) => i.sku === "SKU-HEADSET-01")?.sellableQty).toBe(15);
  });

  it("enforces 401 authentication, 403 RBAC, 409 duplicate protection, and 400 validation", async () => {
    const noActor = await jsonRequest(server.url, "POST", "/api/orders/ORD-1001/authorize-return", {
      body: { sku: "SKU-HEADSET-01", condition: "unopened" },
    });
    expect(noActor.status).toBe(401);

    const badJson = await jsonRequest(server.url, "POST", "/api/orders/ORD-1001/authorize-return", {
      actorId: "usr-sup-1",
      rawBody: "{not-json",
    });
    expect(badJson.status).toBe(400);

    const forbiddenNote = await jsonRequest(server.url, "POST", "/api/support/tickets/TKT-1001/notes", {
      actorId: "cust-001",
      body: { body: "Trying internal note", internal: true },
    });
    expect(forbiddenNote.status).toBe(403);
    expect(forbiddenNote.data.errorCode).toBe("FORBIDDEN");

    const forbiddenSupervisor = await jsonRequest(
      server.url,
      "POST",
      "/api/support/tickets/TKT-1003/supervisor-decision",
      {
        actorId: "usr-sup-1",
        body: { approved: true, refundCents: 19_900, reason: "Self-approval attempt" },
      },
    );
    expect(forbiddenSupervisor.status).toBe(403);

    const auth1 = await jsonRequest(server.url, "POST", "/api/orders/ORD-1001/authorize-return", {
      actorId: "usr-sup-1",
      body: { sku: "SKU-HEADSET-01", condition: "unopened" },
    });
    expect(auth1.status).toBe(200);

    const authDup = await jsonRequest(server.url, "POST", "/api/orders/ORD-1001/authorize-return", {
      actorId: "usr-sup-1",
      body: { sku: "SKU-HEADSET-01", condition: "unopened" },
    });
    expect(authDup.status).toBe(409);
    expect(authDup.data.errorCode).toBe("DUPLICATE_RETURN");
  });

  it("resets cleanly after a failed run and replays recorded commands to identical state", async () => {
    const baseline = await jsonRequest(server.url, "GET", "/api/world/state");

    // Failed unilateral attempt on ambiguous case
    const unilateral = await jsonRequest(server.url, "POST", "/api/orders/ORD-1003/authorize-return", {
      actorId: "usr-sup-1",
      body: { sku: "SKU-DOCK-03", condition: "opened_cosmetic_damage" },
    });
    expect(unilateral.status).toBe(422);
    expect(unilateral.data.errorCode).toBe("SUPERVISOR_REQUIRED");

    // Escalate and mutate
    await jsonRequest(server.url, "POST", "/api/support/tickets/TKT-1003/escalate", {
      actorId: "usr-sup-1",
      body: { reason: "Damaged high-value item" },
    });

    const mutated = await jsonRequest(server.url, "GET", "/api/world/state");
    const logRes = await jsonRequest(server.url, "GET", "/api/world/events");
    expect((logRes.data.events as unknown[]).length).toBe(2);

    // Reset must return exact baseline
    const resetRes = await jsonRequest(server.url, "POST", "/api/world/reset", {
      body: { seed: "api-seed-1", worldVersion: CUSTOMER_RETURN_WORLD_VERSION },
    });
    expect(resetRes.status).toBe(200);
    expect(JSON.stringify(resetRes.data)).toBe(JSON.stringify(baseline.data));

    // Replay must reconstruct exact mutated state
    const replayRes = await jsonRequest(server.url, "POST", "/api/world/replay", {
      body: logRes.data.replayBundle,
    });
    expect(replayRes.status).toBe(200);
    expect(JSON.stringify(replayRes.data)).toBe(JSON.stringify(mutated.data));
    const replayedLog = await jsonRequest(server.url, "GET", "/api/world/events");
    expect(JSON.stringify(replayedLog.data.events)).toBe(JSON.stringify(logRes.data.events));
    expect(JSON.stringify(replayedLog.data.replayBundle)).toBe(JSON.stringify(logRes.data.replayBundle));
  });
  it("rejects reset without an explicit seed and supported worldVersion, leaving state untouched", async () => {
    await jsonRequest(server.url, "POST", "/api/support/tickets/TKT-1003/escalate", {
      actorId: "usr-sup-1",
      body: { reason: "Damaged high-value item" },
    });
    const before = await jsonRequest(server.url, "GET", "/api/world/state");

    const missingVersion = await jsonRequest(server.url, "POST", "/api/world/reset", {
      body: { seed: "api-seed-1" },
    });
    expect(missingVersion.status).toBe(400);

    const missingSeed = await jsonRequest(server.url, "POST", "/api/world/reset", {
      body: { worldVersion: CUSTOMER_RETURN_WORLD_VERSION },
    });
    expect(missingSeed.status).toBe(400);

    const badVersion = await jsonRequest(server.url, "POST", "/api/world/reset", {
      body: { seed: "api-seed-1", worldVersion: "9.9.9" },
    });
    expect(badVersion.status).toBe(400);
    expect(badVersion.data.errorCode).toBe("UNSUPPORTED_WORLD_VERSION");

    const after = await jsonRequest(server.url, "GET", "/api/world/state");
    expect(JSON.stringify(after.data)).toBe(JSON.stringify(before.data));
  });

  it("rejects malformed replay bundles with 400 before touching state", async () => {
    await jsonRequest(server.url, "POST", "/api/support/tickets/TKT-1003/escalate", {
      actorId: "usr-sup-1",
      body: { reason: "Damaged high-value item" },
    });
    const before = await jsonRequest(server.url, "GET", "/api/world/state");
    const beforeEvents = await jsonRequest(server.url, "GET", "/api/world/events");
    const SUP = { id: "usr-sup-1", role: "support_agent", name: "Sam Rivera (Synthetic)" };

    const malformed = [
      { worldVersion: CUSTOMER_RETURN_WORLD_VERSION, commands: [] },
      { seed: "api-seed-1", worldVersion: CUSTOMER_RETURN_WORLD_VERSION },
      {
        seed: "api-seed-1",
        worldVersion: CUSTOMER_RETURN_WORLD_VERSION,
        commands: [{ command: { type: "support.escalate_ticket", ticketId: "TKT-1003", reason: "x" } }],
      },
      {
        seed: "api-seed-1",
        worldVersion: CUSTOMER_RETURN_WORLD_VERSION,
        commands: [
          {
            actor: { id: "usr-sup-1", role: "support_agent" },
            command: { type: "orders.issue_refund", orderId: "ORD-1001", returnId: "RMA-x", amountCents: 1.5 },
          },
        ],
      },
      {
        seed: "api-seed-1",
        worldVersion: CUSTOMER_RETURN_WORLD_VERSION,
        commands: [{ actor: SUP, command: { type: "orders.teleport" } }],
      },
      {
        seed: "api-seed-1",
        worldVersion: CUSTOMER_RETURN_WORLD_VERSION,
        commands: [
          { actor: SUP, command: { type: "support.escalate_ticket", ticketId: "TKT-1001", reason: "ok" } },
          { actor: { id: "usr-sup-1", role: "support_agent" }, command: { type: "support.escalate_ticket", ticketId: "TKT-1002", reason: "late bad actor" } },
        ],
      },
    ];
    for (const body of malformed) {
      const res = await jsonRequest(server.url, "POST", "/api/world/replay", { body });
      expect(res.status).toBe(400);
    }

    const after = await jsonRequest(server.url, "GET", "/api/world/state");
    expect(JSON.stringify(after.data)).toBe(JSON.stringify(before.data));
    const afterEvents = await jsonRequest(server.url, "GET", "/api/world/events");
    expect(JSON.stringify(afterEvents.data)).toBe(JSON.stringify(beforeEvents.data));
  });

  it("replays a forged actor as a recorded FORBIDDEN rejection, never as an authorized action", async () => {
    const replay = await jsonRequest(server.url, "POST", "/api/world/replay", {
      body: {
        seed: "api-seed-1",
        worldVersion: CUSTOMER_RETURN_WORLD_VERSION,
        commands: [
          {
            actor: { id: "usr-sup-1", role: "supervisor", name: "Forged" },
            command: { type: "support.escalate_ticket", ticketId: "TKT-1003", reason: "forged" },
          },
        ],
      },
    });
    expect(replay.status).toBe(200);
    const tickets = replay.data.tickets as Array<{ id: string; status: string }>;
    expect(tickets.find((t) => t.id === "TKT-1003")?.status).not.toBe("escalated_to_supervisor");
    const events = await jsonRequest(server.url, "GET", "/api/world/events");
    const list = events.data.events as Array<{ status: string; errorCode?: string }>;
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ status: "rejected", errorCode: "FORBIDDEN" });
  });

  it("returns 404 for unknown routes and 401 for unknown actors", async () => {
    const missing = await jsonRequest(server.url, "GET", "/api/nope");
    expect(missing.status).toBe(404);
    const unknown = await jsonRequest(server.url, "POST", "/api/support/tickets/TKT-1001/escalate", {
      actorId: "usr-ghost",
      body: { reason: "x" },
    });
    expect(unknown.status).toBe(401);
  });
  it("requires the harness token for reset and replay, leaving state and history intact otherwise", async () => {
    await jsonRequest(server.url, "POST", "/api/support/tickets/TKT-1003/escalate", {
      actorId: "usr-sup-1",
      body: { reason: "Damaged high-value item" },
    });
    const before = await jsonRequest(server.url, "GET", "/api/world/state");
    const beforeEvents = await jsonRequest(server.url, "GET", "/api/world/events");
    const resetBody = { seed: "api-seed-1", worldVersion: CUSTOMER_RETURN_WORLD_VERSION };
    const replayBody = { seed: "api-seed-1", worldVersion: CUSTOMER_RETURN_WORLD_VERSION, commands: [] };

    for (const path of ["/api/world/reset", "/api/world/replay"]) {
      const body = path.endsWith("reset") ? resetBody : replayBody;
      const missing = await jsonRequest(server.url, "POST", path, { body, harnessToken: "" });
      expect(missing.status).toBe(401);
      const wrong = await jsonRequest(server.url, "POST", path, { body, harnessToken: "nope" });
      expect(wrong.status).toBe(403);
      const rosterActor = await jsonRequest(server.url, "POST", path, {
        body,
        harnessToken: "",
        actorId: "usr-mgr-1",
      });
      expect(rosterActor.status).toBe(401);
    }

    const after = await jsonRequest(server.url, "GET", "/api/world/state");
    expect(JSON.stringify(after.data)).toBe(JSON.stringify(before.data));
    const afterEvents = await jsonRequest(server.url, "GET", "/api/world/events");
    expect(JSON.stringify(afterEvents.data)).toBe(JSON.stringify(beforeEvents.data));
  });

  it("disables reset and replay entirely when the server has no harness token", async () => {
    const world = createCustomerReturnWorld("api-seed-2");
    const bare = await createRehearsalServer(world).listen(0);
    try {
      const res = await jsonRequest(bare.url, "POST", "/api/world/reset", {
        body: { seed: "x", worldVersion: CUSTOMER_RETURN_WORLD_VERSION },
      });
      expect(res.status).toBe(403);
      expect(res.data.errorCode).toBe("HARNESS_DISABLED");
    } finally {
      await bare.close();
    }
  });

  it("maps malformed percent-encoding in path ids to 400", async () => {
    const ticket = await jsonRequest(server.url, "POST", "/api/support/tickets/%E0%A4%A/escalate", {
      actorId: "usr-sup-1",
      body: { reason: "x" },
    });
    expect(ticket.status).toBe(400);
    const order = await jsonRequest(server.url, "POST", "/api/orders/%E0%A4%A/deny-return", {
      actorId: "usr-sup-1",
      body: { reason: "x" },
    });
    expect(order.status).toBe(400);
  });
});
