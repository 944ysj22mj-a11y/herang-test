import assert from "node:assert/strict";
import test from "node:test";
import worker from "../src/index.js";
import { hmacSha256Hex, buildQueryString } from "../src/crypto.js";
import { validateOrderSafety } from "../src/safety.js";

const baseEnv = {
  ALLOWED_ORIGIN: "https://944ysj22mj-a11y.github.io",
  ALLOW_REAL_TRADING: "false",
  EMERGENCY_STOP: "false",
  MAX_RISK_PCT: "0.5",
  DAILY_LOSS_LIMIT_PCT: "2.0",
};

test("GET /health returns honest config status with all 5 exchanges", async () => {
  const req = new Request("https://worker.example.com/health", {
    headers: { Origin: "https://944ysj22mj-a11y.github.io" },
  });
  const res = await worker.fetch(req, baseEnv);
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.ok, true);
  assert.equal(data.realTradingEnabled, false);
  assert.equal(data.emergencyStop, false);
  assert.deepEqual(Object.keys(data.exchanges).sort(), ["bingx", "bybit", "mexc", "ourbit", "toobit"]);
  assert.equal(data.exchanges.bybit.supportsTestnet, true);
  assert.equal(data.exchanges.bybit.tradingEnabled, true);
  assert.equal(data.exchanges.toobit.readOnly, true);
  assert.equal(data.exchanges.toobit.supportsTestnet, false);
  assert.equal(data.exchanges.mexc.readOnly, true);
  assert.equal(data.exchanges.bingx.readOnly, true);
  assert.equal(data.exchanges.ourbit.docsStatus, "unverified_unavailable");
  assert.equal(res.headers.get("Access-Control-Allow-Origin"), "https://944ysj22mj-a11y.github.io");
});

test("GET /balance?exchange=ourbit returns honest 501 docs unavailable", async () => {
  const req = new Request("https://worker.example.com/balance?exchange=ourbit");
  const res = await worker.fetch(req, baseEnv);
  assert.equal(res.status, 501);
  const data = await res.json();
  assert.equal(data.ok, false);
  assert.equal(data.code, "DOCS_UNAVAILABLE");
});

test("GET /balance?exchange=bybit fails cleanly when secrets are missing", async () => {
  const req = new Request("https://worker.example.com/balance?exchange=bybit");
  const res = await worker.fetch(req, baseEnv);
  assert.equal(res.status, 400);
  const data = await res.json();
  assert.equal(data.ok, false);
  assert.equal(data.code, "KEYS_NOT_CONFIGURED");
});

test("POST /order blocks non-Bybit exchanges (read-only)", async () => {
  const req = new Request("https://worker.example.com/order", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ exchange: "toobit", side: "BUY", symbol: "BTCUSDT", entryPrice: 90000, stopLoss: 89000 }),
  });
  const res = await worker.fetch(req, baseEnv);
  assert.equal(res.status, 403);
  const data = await res.json();
  assert.equal(data.code, "TRADING_DISABLED_READ_ONLY");
});

test("POST /order blocks real mode when ALLOW_REAL_TRADING=false", async () => {
  const req = new Request("https://worker.example.com/order", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ exchange: "bybit", mode: "real", side: "BUY", symbol: "BTCUSDT", entryPrice: 90000, stopLoss: 89000 }),
  });
  const res = await worker.fetch(req, baseEnv);
  assert.equal(res.status, 403);
  const data = await res.json();
  assert.equal(data.code, "REAL_TRADING_DISABLED");
});

test("POST /test-order rejects non-Bybit testnet", async () => {
  const req = new Request("https://worker.example.com/test-order", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ exchange: "mexc", side: "BUY", symbol: "BTCUSDT", entryPrice: 90000, stopLoss: 89000 }),
  });
  const res = await worker.fetch(req, baseEnv);
  assert.equal(res.status, 403);
  const data = await res.json();
  assert.equal(data.code, "TESTNET_UNAVAILABLE");
});

test("validateOrderSafety enforces stop loss, direction, max risk, max 1 open, emergency stop", async () => {
  // Missing SL
  let res = await validateOrderSafety(baseEnv, { symbol: "BTCUSDT", side: "BUY", entryPrice: 50000 }, 1000, 0);
  assert.equal(res.ok, false);
  assert.equal(res.code, "STOP_LOSS_REQUIRED");

  // Wrong SL side
  res = await validateOrderSafety(baseEnv, { symbol: "BTCUSDT", side: "BUY", entryPrice: 50000, stopLoss: 51000 }, 1000, 0);
  assert.equal(res.ok, false);
  assert.equal(res.code, "INVALID_SL_SIDE");

  // Risk > 0.5%
  res = await validateOrderSafety(baseEnv, { symbol: "BTCUSDT", side: "BUY", entryPrice: 50000, stopLoss: 49500, riskPct: 1.0 }, 1000, 0);
  assert.equal(res.ok, false);
  assert.equal(res.code, "RISK_LIMIT_EXCEEDED");

  // Max 1 open position on live order
  res = await validateOrderSafety(baseEnv, { symbol: "BTCUSDT", side: "BUY", entryPrice: 50000, stopLoss: 49500, riskPct: 0.5 }, 1000, 1, { isTestnet: false });
  assert.equal(res.ok, false);
  assert.equal(res.code, "MAX_OPEN_POSITIONS");

  // Emergency stop active
  res = await validateOrderSafety({ ...baseEnv, EMERGENCY_STOP: "true" }, { symbol: "BTCUSDT", side: "BUY", entryPrice: 50000, stopLoss: 49500 }, 1000, 0);
  assert.equal(res.ok, false);
  assert.equal(res.code, "EMERGENCY_STOP_ACTIVE");

  // Valid order computes safe qty & riskUsd <= $5
  res = await validateOrderSafety(baseEnv, { symbol: "BTCUSDT", side: "BUY", entryPrice: 50000, stopLoss: 49500, takeProfit: 50750, riskPct: 0.5 }, 1000, 0);
  assert.equal(res.ok, true);
  assert.equal(res.riskUsd, 5);
  assert.equal(res.qty, 0.01);
});

test("hmacSha256Hex matches Node crypto HMAC-SHA256 and preserves query order", async () => {
  const { createHmac } = await import("node:crypto");
  const expected = createHmac("sha256", "secret").update("a=1&b=2").digest("hex");
  const sig = await hmacSha256Hex("secret", "a=1&b=2");
  assert.equal(sig, expected);
  assert.equal(buildQueryString({ z: 1, a: 2 }, { sort: false }), "z=1&a=2");
  assert.equal(buildQueryString({ z: 1, a: 2 }, { sort: true }), "a=2&z=1");
});
