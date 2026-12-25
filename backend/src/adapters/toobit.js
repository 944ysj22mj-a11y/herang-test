import { buildQueryString, fetchJsonSafe, hmacSha256Hex } from "../crypto.js";

const TOOBIT_BASE = "https://api.toobit.com";

export function getToobitMeta(env) {
  const configured = Boolean(env.TOOBIT_API_KEY && env.TOOBIT_API_SECRET);
  return {
    id: "toobit",
    name: "Toobit",
    nameFa: "توبیت",
    configured,
    hasTestnetKeys: false,
    hasRealKeys: configured,
    supportsTestnet: false,
    tradingEnabled: false,
    readOnly: true,
    docsStatus: "official_read_only",
    noteFa: "توبیت محیط Testnet/Sandbox اختصاصی ندارد؛ در این فاز فقط خواندن موجودی (Read-Only) فعال است و معامله غیرفعال می‌باشد.",
  };
}

async function signedToobitGet(env, path, params = {}) {
  const apiKey = env.TOOBIT_API_KEY;
  const apiSecret = env.TOOBIT_API_SECRET;
  if (!apiKey || !apiSecret) {
    return {
      ok: false,
      status: 400,
      code: "KEYS_NOT_CONFIGURED",
      error: "کلیدهای TOOBIT_API_KEY / TOOBIT_API_SECRET روی سرور تنظیم نشده‌اند.",
    };
  }
  // Toobit official spec: exact parameter order in queryString signed with lowercase hex HMAC-SHA256
  const query = buildQueryString({ ...params, recvWindow: 5000, timestamp: Date.now() });
  const signature = await hmacSha256Hex(apiSecret, query);
  const url = `${TOOBIT_BASE}${path}?${query}&signature=${signature}`;
  return fetchJsonSafe(url, {
    method: "GET",
    headers: { "X-BB-APIKEY": apiKey },
  });
}

export async function getToobitBalance(env) {
  // Query Spot account (/api/v1/account) and USDT-M Futures balance (/api/v1/futures/balance)
  const [spotRes, futRes] = await Promise.all([
    signedToobitGet(env, "/api/v1/account"),
    signedToobitGet(env, "/api/v1/futures/balance"),
  ]);

  if (spotRes.code === "KEYS_NOT_CONFIGURED") return spotRes;
  if (!spotRes.ok && !futRes.ok) {
    return {
      ok: false,
      status: spotRes.status || 502,
      code: "TOOBIT_API_ERROR",
      error: spotRes.data?.msg || futRes.data?.msg || "خطا در دریافت موجودی Toobit",
    };
  }

  const balances = [];
  let usdtTotal = 0;
  let usdtAvailable = 0;

  if (spotRes.ok && Array.isArray(spotRes.data?.balances)) {
    for (const b of spotRes.data.balances) {
      const free = Number(b.free || 0);
      const locked = Number(b.locked || 0);
      const total = free + locked;
      if (total > 0) {
        balances.push({ account: "spot", coin: b.asset, equity: total, available: free });
        if (b.asset === "USDT") {
          usdtTotal += total;
          usdtAvailable += free;
        }
      }
    }
  }

  if (futRes.ok && Array.isArray(futRes.data)) {
    for (const b of futRes.data) {
      const coin = b.coin || b.asset;
      const total = Number(b.balance || 0);
      const avail = Number(b.availableBalance || 0);
      if (total > 0) {
        balances.push({ account: "futures", coin, equity: total, available: avail });
        if (coin === "USDT") {
          usdtTotal += total;
          usdtAvailable += avail;
        }
      }
    }
  }

  return {
    ok: true,
    exchange: "toobit",
    mode: "real",
    status: "connected_real",
    readOnly: true,
    equityUsd: usdtTotal > 0 ? Math.round(usdtTotal * 100) / 100 : balances.length ? usdtTotal : 0,
    availableUsd: Math.round(usdtAvailable * 100) / 100,
    balances,
    updatedAt: new Date().toISOString(),
  };
}
