#!/usr/bin/env node
// Zero-dependency stdio MCP bridge for goodesign-mcp.
// NEVER writes diagnostics to stdout (stdout is strictly reserved for JSON-RPC frames).

import process from "node:process";
import readline from "node:readline";
import { processBridgeMessage } from "../lib/bridge.mjs";

const MAX_LINE_BYTES = 512 * 1024;
const DEFAULT_ENDPOINT = "https://www.goodesign.io/api/mcp";

const apiKey = (process.env.GOODESIGN_API_KEY ?? "").trim();
if (!apiKey) {
  process.stderr.write(
    "[goodesign-mcp] GOODESIGN_API_KEY is missing. Create one at https://www.goodesign.io/account#mcp-api-keys\n",
  );
  process.exit(1);
}

const rawEndpoint = (process.env.GOODESIGN_MCP_URL ?? DEFAULT_ENDPOINT).trim();
let endpointUrl;
try {
  endpointUrl = new URL(rawEndpoint);
} catch {
  process.stderr.write(`[goodesign-mcp] Invalid GOODESIGN_MCP_URL: ${rawEndpoint}\n`);
  process.exit(1);
}

const isLocalDev = endpointUrl.hostname === "127.0.0.1" || endpointUrl.hostname === "localhost";
if (endpointUrl.protocol !== "https:" && !(isLocalDev && endpointUrl.protocol === "http:")) {
  process.stderr.write("[goodesign-mcp] GOODESIGN_MCP_URL must use https://\n");
  process.exit(1);
}

const outputDir = process.env.GOODESIGN_OUTPUT_DIR?.trim() || process.cwd();
let negotiatedProto = "2025-11-25";

async function uploadImage(uploadUrl, buffer, mime) {
  const res = await fetch(uploadUrl, {
    method: "POST",
    headers: {
      authorization: `Bearer ${apiKey}`,
      "content-type": mime,
    },
    body: buffer,
    signal: AbortSignal.timeout(30_000),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.ok || !json.upload_id) {
    throw new Error(json?.message || `Upload failed with HTTP ${res.status}`);
  }
  return json.upload_id;
}

async function postRpc(endpoint, body) {
  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      authorization: `Bearer ${apiKey}`,
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
      "mcp-protocol-version": negotiatedProto,
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(60_000),
  });
  const headerProto = res.headers.get("mcp-protocol-version");
  if (headerProto) negotiatedProto = headerProto;
  if (res.status === 202) return null;
  const text = await res.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`Invalid JSON response from server (HTTP ${res.status})`);
  }
}

async function downloadImage(url) {
  const res = await fetch(url, {
    method: "GET",
    headers: { authorization: `Bearer ${apiKey}` },
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) {
    throw new Error(`Image download failed with HTTP ${res.status}`);
  }
  return Buffer.from(await res.arrayBuffer());
}

const rl = readline.createInterface({
  input: process.stdin,
  crlfDelay: Infinity,
});

const inflight = new Set();

rl.on("line", (line) => {
  if (!line.trim()) return;
  if (Buffer.byteLength(line, "utf8") > MAX_LINE_BYTES) {
    process.stdout.write(
      `${JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32600, message: "Request frame too large." } })}\n`,
    );
    return;
  }

  let parsed;
  try {
    parsed = JSON.parse(line);
  } catch {
    process.stdout.write(
      `${JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error." } })}\n`,
    );
    return;
  }

  const p = processBridgeMessage(parsed, {
    endpoint: endpointUrl.href,
    outputDir,
    uploadImage,
    postRpc,
    downloadImage,
  })
    .then((reply) => {
      if (reply) {
        process.stdout.write(`${JSON.stringify(reply)}\n`);
      }
    })
    .catch((err) => {
      process.stderr.write(`[goodesign-mcp] ${err instanceof Error ? err.message : String(err)}\n`);
      const hasId =
        parsed &&
        typeof parsed === "object" &&
        !Array.isArray(parsed) &&
        Object.prototype.hasOwnProperty.call(parsed, "id") &&
        parsed.id !== undefined;
      if (hasId) {
        process.stdout.write(
          `${JSON.stringify({
            jsonrpc: "2.0",
            id: parsed.id,
            error: {
              code: -32603,
              message: err instanceof Error ? err.message : "Bridge internal error.",
            },
          })}\n`,
        );
      }
    })
    .finally(() => {
      inflight.delete(p);
    });

  inflight.add(p);
});

rl.on("close", async () => {
  await Promise.allSettled([...inflight]);
  process.exit(0);
});
