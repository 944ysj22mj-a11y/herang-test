import { buildQueryString, fetchJsonSafe, hmacSha256Hex } from "../crypto.js";

const MAINNET_BASE = "https://api.bybit.com";
const TESTNET_BASE = "https://api-testnet.bybit.com";
const RECV_WINDOW = "5000";

function getCreds(env, mode = "testnet") {
  const isTestnet = mode !== "real";
  const apiKey = isTestnet ? env.BYBIT_TESTNET_API_KEY : env.BYBIT_API_KEY;
  const apiSecret = isTestnet ? env.BYBIT_TESTNET_API_SECRET : env.BYBIT_API_SECRET;
  const baseUrl = isTestnet ? TESTNET_BASE : MAINNET_BASE;
  return { apiKey, apiSecret, baseUrl, isTestnet };
}

export function getBybitMeta(env) {
  const hasTestnet = Boolean(env.BYBIT_TESTNET_API_KEY && env.BYBIT_TESTNET_API_SECRET);
  const hasReal = Boolean(env.BYBIT_API_KEY && env.BYBIT_API_SECRET);
  return {
    id: "bybit",
    name: "Bybit",
    nameFa: "بای‌بیت",
    configured: hasTestnet || hasReal,
    hasTestnetKeys: hasTestnet,
    hasRealKeys: hasReal,
    supportsTestnet: true,
    tradingEnabled: true,
    readOnly: false,
    docsStatus: "official_v5",
    noteFa: "پشتیبانی کامل از Bybit v5 (Testnet و Real با SL اجباری و محدودیت ریسک).",
  };
}

async function signedBybitRequest(env, mode, method, path, params = {}) {
  const { apiKey, apiSecret, baseUrl, isTestnet } = getCreds(env, mode);
  if (!apiKey || !apiSecret) {
    return {
      ok: false,
      status: 400,
      error: isTestnet
        ? "کلیدهای BYBIT_TESTNET_API_KEY / BYBIT_TESTNET_API_SECRET روی سرور تنظیم نشده‌اند."
        : "کلیدهای BYBIT_API_KEY / BYBIT_API_SECRET روی سرور تنظیم نشده‌اند.",
      code: "KEYS_NOT_CONFIGURED",
    };
  }

  const timestamp = String(Date.now());
  let url = `${baseUrl}${path}`;
  let payloadStr = "";
  let body;
  const headers = {
    "X-BAPI-API-KEY": apiKey,
    "X-BAPI-TIMESTAMP": timestamp,
    "X-BAPI-RECV-WINDOW": RECV_WINDOW,
  };

  if (method === "GET") {
    payloadStr = buildQueryString(params);
    if (payloadStr) url += `?${payloadStr}`;
  } else {
    payloadStr = JSON.stringify(params);
    body = payloadStr;
    headers["Content-Type"] = "application/json";
  }

  // Official Bybit v5 prehash string: timestamp + apiKey + recvWindow + (queryString || jsonBody)
  const prehash = `${timestamp}${apiKey}${RECV_WINDOW}${payloadStr}`;
  headers["X-BAPI-SIGN"] = await hmacSha256Hex(apiSecret, prehash);

  const res = await fetchJsonSafe(url, { method, headers, body });
  if (!res.ok) {
    return { ok: false, status: res.status || 502, error: res.data?.retMsg || `Bybit HTTP ${res.status}`, code: "BYBIT_HTTP_ERROR", raw: res.data };
  }
  if (res.data?.retCode !== 0) {
    return { ok: false, status: 400, error: res.data?.retMsg || `Bybit retCode ${res.data?.retCode}`, code: `BYBIT_${res.data?.retCode}`, raw: res.data };
  }
  return { ok: true, status: 200, data: res.data.result, mode: isTestnet ? "testnet" : "real" };
}

export async function getBybitBalance(env, mode = "testnet") {
  const res = await signedBybitRequest(env, mode, "GET", "/v5/account/wallet-balance", { accountType: "UNIFIED" });
  if (!res.ok) return res;
  const acct = res.data?.list?.[0];
  const totalEquity = Number(acct?.totalEquity ?? 0);
  const totalAvailable = Number(acct?.totalAvailableBalance ?? 0);
  const coins = Array.isArray(acct?.coin)
    ? acct.coin
        .map((c) => ({
          coin: c.coin,
          equity: Number(c.equity || 0),
          available: Number(c.availableToWithdraw || c.walletBalance || 0),
          usdValue: Number(c.usdValue || 0),
        }))
        .filter((c) => c.equity > 0 || c.usdValue > 0)
    : [];
  return {
    ok: true,
    exchange: "bybit",
    mode: res.mode,
    status: res.mode === "testnet" ? "connected_testnet" : "connected_real",
    equityUsd: Number.isFinite(totalEquity) ? totalEquity : null,
    availableUsd: Number.isFinite(totalAvailable) ? totalAvailable : null,
    balances: coins,
    updatedAt: new Date().toISOString(),
  };
}

export async function getBybitPositions(env, mode = "testnet", category = "linear", symbol = "") {
  const params = { category, settleCoin: "USDT" };
  if (symbol) params.symbol = symbol.toUpperCase();
  const res = await signedBybitRequest(env, mode, "GET", "/v5/position/list", params);
  if (!res.ok) return res;
  const list = Array.isArray(res.data?.list) ? res.data.list : [];
  const open = list
    .filter((p) => Number(p.size || 0) > 0)
    .map((p) => ({
      exchange: "bybit",
      symbol: p.symbol,
      side: p.side === "Buy" ? "BUY" : "SELL",
      size: Number(p.size),
      entryPrice: Number(p.avgPrice),
      markPrice: Number(p.markPrice),
      unrealisedPnl: Number(p.unrealisedPnl || 0),
      stopLoss: p.stopLoss ? Number(p.stopLoss) : null,
      takeProfit: p.takeProfit ? Number(p.takeProfit) : null,
      leverage: p.leverage || null,
      category,
    }));
  return { ok: true, exchange: "bybit", mode: res.mode, positions: open, updatedAt: new Date().toISOString() };
}

export async function placeBybitOrder(env, mode, checkedOrder, orderType = "Market") {
  const payload = {
    category: "linear",
    symbol: checkedOrder.symbol,
    side: checkedOrder.side === "BUY" ? "Buy" : "Sell",
    orderType: orderType === "Limit" ? "Limit" : "Market",
    qty: String(checkedOrder.qty),
    stopLoss: String(checkedOrder.stopLoss),
    slTriggerBy: "MarkPrice",
    tpslMode: "Full",
    timeInForce: orderType === "Limit" ? "GTC" : "IOC",
  };
  if (orderType === "Limit") {
    payload.price = String(checkedOrder.entry);
  }
  if (checkedOrder.takeProfit !== null) {
    payload.takeProfit = String(checkedOrder.takeProfit);
    payload.tpTriggerBy = "MarkPrice";
  }
  const res = await signedBybitRequest(env, mode, "POST", "/v5/order/create", payload);
  if (!res.ok) return res;
  return {
    ok: true,
    exchange: "bybit",
    mode: res.mode,
    orderId: res.data?.orderId || null,
    orderLinkId: res.data?.orderLinkId || null,
    symbol: checkedOrder.symbol,
    side: checkedOrder.side,
    qty: checkedOrder.qty,
    stopLoss: checkedOrder.stopLoss,
    takeProfit: checkedOrder.takeProfit,
    riskUsd: checkedOrder.riskUsd,
    createdAt: new Date().toISOString(),
  };
}

export async function closeBybitPosition(env, mode, symbol, side, qty) {
  const closeSide = String(side).toUpperCase() === "BUY" ? "Sell" : "Buy";
  const payload = {
    category: "linear",
    symbol: String(symbol).toUpperCase(),
    side: closeSide,
    orderType: "Market",
    qty: String(qty),
    reduceOnly: true,
    closeOnTrigger: true,
    timeInForce: "IOC",
  };
  const res = await signedBybitRequest(env, mode, "POST", "/v5/order/create", payload);
  if (!res.ok) return res;
  return {
    ok: true,
    exchange: "bybit",
    mode: res.mode,
    closed: true,
    orderId: res.data?.orderId || null,
    symbol: payload.symbol,
    qty: Number(qty),
    closedAt: new Date().toISOString(),
  };
}
