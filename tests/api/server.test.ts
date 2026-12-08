import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { createCustomerReturnWorld } from "../../src/index.js";
import { createRehearsalServer, type RunningRehearsalServer } from "../../src/server/http.js";

async function jsonRequest(
  baseUrl: string,
  method: string,
  path: string,
  options?: { actorId?: string; body?: unknown; rawBody?: string },
) {
  const headers: Record<string, string> = {};
  if (options?.actorId) headers["x-actor-id"] = options.actorId;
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
    server = await createRehearsalServer(world).listen(0);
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
      actorId: "usr-cust-1",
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
      body: { seed: "api-seed-1" },
    });
    expect(resetRes.status).toBe(200);
    expect(JSON.stringify(resetRes.data)).toBe(JSON.stringify(baseline.data));

    // Replay must reconstruct exact mutated state
    const replayRes = await jsonRequest(server.url, "POST", "/api/world/replay", {
      body: { seed: "api-seed-1", commands: logRes.data.commandLog },
    });
    expect(replayRes.status).toBe(200);
    expect(JSON.stringify(replayRes.data)).toBe(JSON.stringify(mutated.data));
  });
});
