import { page } from "./page.js";
import { createServer } from "node:http";
import type { openCase } from "./case.js";

type Session = ReturnType<typeof openCase>;
const methods = new Map([
  ["GET /api/decision", "decision.read"],
  ["GET /api/explanation", "divergence.explain"],
  ["GET /api/advice", "proposal.suggest"],
  ["POST /api/preview", "proposal.preview"],
]);

export function api(session: Session) {
  return createServer(async (req, res) => {
    const send = (status: number, body: unknown) => {
      res.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store" });
      res.end(JSON.stringify(body));
    };
    const host = "127.0.0.1:" + req.socket.localPort;
    const origin = req.headers.origin;
    if (req.headers.host !== host || (origin !== undefined && origin !== "http://" + host)) {
      return send(403, { error: "LOCAL_ONLY" });
    }
    if (req.method === "GET" && req.url === "/") {
      res.writeHead(200, {
        "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store",
        "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; " +
          "script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; connect-src 'self'",
      });
      return res.end(page);
    }
    const name = methods.get(req.method + " " + req.url);
    if (!name) return send(404, { error: "UNKNOWN_ROUTE" });
    try {
      const chunks: Buffer[] = [];
      let bytes = 0;
      for await (const chunk of req) {
        bytes += chunk.length;
        if (bytes > 16384) return send(413, { error: "TOO_LARGE" });
        chunks.push(chunk);
      }
      if (req.method === "GET" && bytes) return send(400, { error: "UNEXPECTED_BODY" });
      const args = bytes ? JSON.parse(Buffer.concat(chunks).toString()) : {};
      send(200, session.call(name, args));
    } catch (error) {
      const stale = error instanceof Error && error.message === "STALE_PROPOSAL";
      send(stale ? 409 : 400, { error: stale ? "STALE_PROPOSAL" : "INVALID_REQUEST" });
    }
  });
}

const labels = [
  "Read the one selected practice decision.",
  "Explain the rule change using the acting role's visible inputs.",
  "Suggest a fallible action from fictional local examples. No changes are applied.",
  "Preview one proposed action against the selected revision without applying it.",
];
const tools = [...methods.values()].map((name, index) => ({
  name, description: labels[index], annotations: { readOnlyHint: true },
  inputSchema: name === "proposal.preview" ? {
    type: "object", additionalProperties: false, required: ["schema", "caseId", "revision", "action"],
    properties: {
      schema: { type: "string", const: "proposal.v1" }, caseId: { type: "string" },
      revision: { type: "string" }, action: { type: "string", enum: ["uphold", "reopen"] },
    },
  } : { type: "object", properties: {}, additionalProperties: false },
}));

function object(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === "object" && !Array.isArray(v);
}

// MCP over newline-delimited JSON-RPC, one independent session per process.
export function protocol(session: Session) {
  let state: "new" | "initializing" | "ready" = "new";
  return (message: unknown) => {
    const jsonrpc = "2.0";
    if (!object(message) || message.jsonrpc !== jsonrpc || typeof message.method !== "string") {
      return { jsonrpc, id: null, error: { code: -32600, message: "Invalid request" } };
    }
    const { id, method, params } = message;
    if (id === undefined) {
      if (method === "notifications/initialized" && state === "initializing") state = "ready";
      return;
    }
    const fail = (code: number, message: string) => ({ jsonrpc, id, error: { code, message } });
    const reply = (result: unknown) => ({ jsonrpc, id, result });
    if (method === "ping") return reply({});
    if (method === "initialize" && state === "new") {
      if (!object(params) || typeof params.protocolVersion !== "string") return fail(-32602, "Missing version");
      state = "initializing";
      return reply({
        protocolVersion: "2025-06-18", capabilities: { tools: {} },
        serverInfo: { name: "rehearsal-decision", version: "1.0.0" },
      });
    }
    if (state !== "ready") return fail(-32002, "Initialize first");
    if (method === "tools/list") return reply({ tools });
    if (method !== "tools/call") return fail(-32601, "Unknown method");
    if (!object(params) || typeof params.name !== "string" || !tools.some(t => t.name === params.name)) {
      return fail(-32602, "Unknown tool");
    }
    try {
      const data = session.call(params.name, params.arguments === undefined ? {} : params.arguments);
      return reply({ content: [{ type: "text", text: JSON.stringify(data) }], structuredContent: data });
    } catch (error) {
      const text = error instanceof Error && error.message === "STALE_PROPOSAL" ? "STALE_PROPOSAL" : "INVALID_REQUEST";
      return reply({ content: [{ type: "text", text }], isError: true });
    }
  };
}
