#!/usr/bin/env node

const base = process.env.DATA_INSIGHTS_URL || "http://localhost:3000";

async function get(path) {
  const response = await fetch(`${base}${path}`);
  if (!response.ok) throw new Error(`${response.status} ${response.statusText}`);
  return response.json();
}

function result(value) {
  return { content: [{ type: "text", text: JSON.stringify(value, null, 2) }] };
}

async function handle(message) {
  if (message.method === "initialize") {
    return { jsonrpc: "2.0", id: message.id, result: { protocolVersion: "2025-03-26", capabilities: { tools: {} }, serverInfo: { name: "data-insights", version: "2.0.0" } } };
  }
  if (message.method === "notifications/initialized") return null;
  if (message.method === "tools/list") {
    return { jsonrpc: "2.0", id: message.id, result: { tools: [
      { name: "get_live_posts", description: "Get current live posts and story permalinks. Reports are intentionally excluded.", inputSchema: { type: "object", properties: { limit: { type: "integer", minimum: 1, maximum: 100 }, offset: { type: "integer", minimum: 0, maximum: 10000 } } } },
      { name: "search_live_posts", description: "Search current live posts by keyword, topic, category, or source. Reports are intentionally excluded.", inputSchema: { type: "object", properties: { query: { type: "string", description: "Search term" }, category: { type: "string", description: "Optional news-section filter" }, topic: { type: "string", description: "Optional topic filter" }, limit: { type: "integer", minimum: 1, maximum: 50 }, offset: { type: "integer", minimum: 0 } }, required: ["query"] } },
      { name: "get_trends", description: "Get topics/sections accelerating right now (momentum vs baseline) plus cross-story themes. Live analysis only — daily/weekly reports stay excluded.", inputSchema: { type: "object", properties: {} } },
      { name: "get_ideas", description: "Browse or search the full uncapped vault of grounded startup and business blueprints.", inputSchema: { type: "object", properties: { limit: { type: "integer", minimum: 1, maximum: 100 }, offset: { type: "integer", minimum: 0 }, sort: { type: "string", enum: ["conviction", "newest", "signal", "novelty"] }, category: { type: "string", description: "Optional desk filter" }, query: { type: "string", description: "Optional keyword filter" } } } },
      { name: "generate_ideas", description: "Generate grounded, buildable ideas from live posts and their assessments (uses ADMIN_TOKEN env var when required).", inputSchema: { type: "object", properties: { limit: { type: "integer", minimum: 1, maximum: 5 } } } },
    ] } };
  }
  if (message.method === "tools/call") {
    const name = message.params?.name;
    if (name === "get_live_posts") {
      const limit = Math.min(100, Math.max(1, Number(message.params?.arguments?.limit || 40)));
      const offset = Math.min(10000, Math.max(0, Number(message.params?.arguments?.offset || 0)));
      const portal = await get(`/api/portal?limit=${limit}&offset=${offset}`);
      return { jsonrpc: "2.0", id: message.id, result: result({ total: portal.total, offset, limit, posts: portal.cards || [] }) };
    }
    if (name === "search_live_posts") {
      const args = message.params?.arguments || {};
      const params = new URLSearchParams({ q: String(args.query || "").slice(0, 200) });
      if (args.category) params.set("category", String(args.category));
      if (args.topic) params.set("topic", String(args.topic));
      params.set("limit", String(Math.min(50, Math.max(1, Number(args.limit || 20)))));
      params.set("offset", String(Math.min(10000, Math.max(0, Number(args.offset || 0)))));
      const search = await get(`/api/search?${params.toString()}`);
      return { jsonrpc: "2.0", id: message.id, result: result({ total: search.total, query: search.query, results: search.results }) };
    }
    if (name === "get_trends") {
      const trends = await get("/api/trends");
      return { jsonrpc: "2.0", id: message.id, result: result({ generatedAt: trends.generatedAt, trends: trends.trends, themes: trends.themes }) };
    }
    if (name === "get_ideas") {
      const args = message.params?.arguments || {};
      const params = new URLSearchParams();
      params.set("limit", String(Math.min(100, Math.max(1, Number(args.limit || 20)))));
      params.set("offset", String(Math.max(0, Number(args.offset || 0))));
      if (args.sort) params.set("sort", String(args.sort));
      if (args.category) params.set("category", String(args.category));
      if (args.query) params.set("q", String(args.query).slice(0, 200));
      const payload = await get(`/api/ideas?${params.toString()}`);
      return { jsonrpc: "2.0", id: message.id, result: result(payload) };
    }
    if (name === "generate_ideas") {
      const limit = Math.min(5, Math.max(1, Number(message.params?.arguments?.limit || 2)));
      const headers = {
        "Content-Type": "application/json",
        ...(process.env.ADMIN_TOKEN ? { "X-Admin-Token": process.env.ADMIN_TOKEN } : {}),
      };
      return { jsonrpc: "2.0", id: message.id, result: result(await fetch(`${base}/api/ideas/generate`, { method: "POST", headers, body: JSON.stringify({ limit }) }).then(async (response) => { if (!response.ok) throw new Error(`${response.status} ${response.statusText}`); return response.json(); })) };
    }
    return { jsonrpc: "2.0", id: message.id, error: { code: -32602, message: `Unknown tool: ${name}` } };
  }
  return { jsonrpc: "2.0", id: message.id, error: { code: -32601, message: "Method not found" } };
}

let buffer = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", async (chunk) => {
  buffer += chunk;
  let newline;
  while ((newline = buffer.indexOf("\n")) >= 0) {
    const line = buffer.slice(0, newline).trim();
    buffer = buffer.slice(newline + 1);
    if (!line) continue;
    try {
      const response = await handle(JSON.parse(line));
      if (response) process.stdout.write(`${JSON.stringify(response)}\n`);
    } catch (error) {
      process.stdout.write(`${JSON.stringify({ jsonrpc: "2.0", error: { code: -32603, message: error.message } })}\n`);
    }
  }
});
