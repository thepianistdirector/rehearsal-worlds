import { afterEach, beforeEach, expect, it } from "vitest";
import { RehearsalWorld } from "../../src/domain/world.js";
import { createRehearsalServer, type RunningRehearsalServer } from "../../src/server/http.js";

const harnessToken = "synthetic-operator";
const seed = "private-shift-seed";
let server: RunningRehearsalServer;
let world: RehearsalWorld;

beforeEach(async () => {
  world = new RehearsalWorld(seed);
  const support = world.snapshot().actors.find(a => a.role === "support_agent")!;
  world.applyCommand(support, {
    type: "support.add_note", ticketId: "TKT-1001", internal: true, body: "Staff only",
  });
  world.applyCommand(support, {
    type: "orders.authorize_return", orderId: "ORD-1001", sku: "SKU-HEADSET-01", condition: "unopened",
  });
  server = await createRehearsalServer(world, { harnessToken }).listen(0);
});

afterEach(() => server.close());

async function get(path: string, actor?: string, token?: string) {
  const headers = new Headers();
  if (actor) headers.set("x-actor-id", actor);
  if (token) headers.set("x-harness-token", token);
  const response = await fetch(server.url + "/api/" + path, { headers });
  const body = await response.json();
  return { status: response.status, body };
}

it.each(["support/tickets", "orders", "inventory"])("requires a known actor for %s", async path => {
  expect((await get(path)).status).toBe(401);
  expect((await get(path, "stranger", harnessToken)).status).toBe(401);
});

it.each(["world/state", "world/events"])("requires operator access for %s", async path => {
  expect((await get(path, "usr-mgr-1")).status).toBe(401);
  expect((await get(path, "usr-sup-1", "wrong")).status).toBe(403);
  const allowed = await get(path, undefined, harnessToken);
  expect(allowed.status).toBe(200);
  expect(JSON.stringify(allowed.body)).toContain(seed);
  const disabled = await createRehearsalServer(world).listen(0);
  try {
    expect((await fetch(disabled.url + "/api/" + path)).status).toBe(403);
  } finally {
    await disabled.close();
  }
});

it("exposes no world identifiers, command history or bundle to a role", async () => {
  for (const path of ["health", "world/state", "world/events", "support/tickets", "orders", "inventory"]) {
    const { body } = await get(path, "usr-mgr-1");
    expect(JSON.stringify(body)).not.toContain(seed);
    expect(JSON.stringify(body)).not.toContain(world.snapshot().runId);
    expect(body).not.toHaveProperty("events");
    expect(body).not.toHaveProperty("replayBundle");
    expect(body).not.toHaveProperty("actors");
  }
  expect((await get("health")).body).toEqual({ ok: true, scenarioId: "customer-return", worldVersion: "0.1.0" });
});

it("scopes tickets, orders and related records by customer", async () => {
  const { body } = await get("support/tickets", "cust-001");
  expect(body.tickets.map((t: { id: string }) => t.id)).toEqual(["TKT-1001"]);
  expect(JSON.stringify(body)).not.toContain("Staff only");
  const other = await get("orders", "cust-002");
  expect(other.body.orders).toHaveLength(1);
  expect(other.body.orders[0].id).toBe("ORD-1002");
  expect(other.body.returns).toEqual([]);
  expect((await get("inventory", "cust-001")).body.inventory).toEqual([]);
});

it("gives the warehouse receipts without customer data and preserves staff views", async () => {
  const clerk = "usr-wh-1";
  expect((await get("support/tickets", clerk)).body.tickets).toEqual([]);
  expect((await get("inventory", clerk)).body.inventory).toHaveLength(3);
  const { body } = await get("orders", clerk);
  expect(body.returns).toHaveLength(1);
  expect(body.orders).toEqual([]);
  expect(body.refunds).toEqual([]);
  expect(JSON.stringify(body)).not.toContain("@");
  for (const role of ["usr-mgr-1", "usr-sup-1"]) {
    expect((await get("support/tickets", role)).body.tickets).toEqual(world.snapshot().tickets);
  }
});
