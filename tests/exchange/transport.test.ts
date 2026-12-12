import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { openCase } from "../../src/exchange/case.js";
import { api, protocol } from "../../src/exchange/transport.js";

const sample = JSON.parse(readFileSync("tests/exchange/example.json", "utf8"));

it("requires initialization, offers four tools and returns the same suggestion as HTTP", async () => {
  const session = openCase(sample);
  const handle = protocol(session);
  const request = (method: string, params = {}) => handle({ jsonrpc: "2.0", id: 1, method, params });
  expect(request("tools/list")).toHaveProperty("error");
  expect(request("initialize", { protocolVersion: "2025-06-18" })).toMatchObject({
    result: { protocolVersion: "2025-06-18", capabilities: { tools: {} } },
  });
  expect(handle({ jsonrpc: "2.0", method: "notifications/initialized" })).toBeUndefined();
  expect(request("tools/list")).toHaveProperty("result.tools.length", 4);
  const call = (name: string, args = {}) => request("tools/call", { name, arguments: args });
  expect(call("role.takeover")).toHaveProperty("error");
  expect(call("decision.read", { seed: "hidden" })).toHaveProperty("result.isError", true);
  const expected = session.suggest();
  expect(call("proposal.suggest")).toHaveProperty("result.structuredContent", expected);
  const server = api(session);
  await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
  try {
    const address = server.address();
    if (!address || typeof address === "string") throw new Error("No port");
    const base = "http://127.0.0.1:" + address.port;
    const result = await fetch(base + "/api/advice");
    expect(await result.json()).toEqual(expected);
    expect((await fetch(base + "/api/decision")).status).toBe(200);
    expect((await fetch(base + "/api/decision?role=supervisor")).status).toBe(404);
    expect((await fetch(base + "/api/decision", { headers: { origin: "https://example.invalid" } })).status).toBe(403);
    expect((await fetch(base + "/api/world/state")).status).toBe(404);
    const submit = (body: string) => fetch(base + "/api/preview", { method: "POST", body });
    expect((await submit(JSON.stringify(expected.proposal))).status).toBe(200);
    expect((await submit("{")).status).toBe(400);
    expect((await submit("x".repeat(20000))).status).toBe(413);
  } finally {
    server.close();
  }
});

it("offers a same-origin role preview and keeps operator routes unavailable", async () => {
  const server = api(openCase(sample));
  await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
  try {
    const address = server.address();
    if (!address || typeof address === "string") throw new Error("No port");
    const base = "http://127.0.0.1:" + address.port;
    const page = await fetch(base);
    expect(page.status).toBe(200);
    expect(page.headers.get("content-security-policy")).toContain("frame-ancestors 'none'");
    expect(await page.text()).toContain("Download proposal");
    const preview = (origin: string) => fetch(base + "/api/preview", {
      method: "POST", headers: { origin }, body: JSON.stringify(openCase(sample).suggest().proposal),
    });
    expect((await preview(base + ".invalid")).status).toBe(403);
    expect((await preview("null")).status).toBe(403);
    expect(await (await preview(base)).json()).toMatchObject({ applied: false, caseId: sample.caseId });
    expect((await fetch(base + "/api/accept", { method: "POST" })).status).toBe(404);
    expect((await fetch(base + "/api/ledger")).status).toBe(404);
  } finally { server.close(); }
});
