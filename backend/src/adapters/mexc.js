import { buildQueryString, fetchJsonSafe, hmacSha256Hex } from "../crypto.js";

const MEXC_BASE = "https://api.mexc.com";

export function getMexcMeta(env) {
  const configured = Boolean(env.MEXC_API_KEY && env.MEXC_API_SECRET);
  return {
    id: "mexc",
    name: "MEXC",
    nameFa: "مکسی",
    configured,
    hasTestnetKeys: false,
    hasRealKeys: configured,
    supportsTestnet: false,
    tradingEnabled: false,
    readOnly: true,
    docsStatus: "official_spot_read_only",
    noteFa: "MEXC محیط Testnet عمومی برای Spot v3 ندارد و API سفارش‌گذاری فیوچرز محدود است؛ فعلاً فقط خواندن موجودی (Spot Read-Only) فعال است.",
  };
}

export async function getMexcBalance(env) {
  const apiKey = env.MEXC_API_KEY;
  const apiSecret = env.MEXC_API_SECRET;
  if (!apiKey || !apiSecret) {
    return {
      ok: false,
      status: 400,
      code: "KEYS_NOT_CONFIGURED",
      error: "کلیدهای MEXC_API_KEY / MEXC_API_SECRET روی سرور تنظیم نشده‌اند.",
    };
  }

  const query = buildQueryString({ recvWindow: 5000, timestamp: Date.now() });
  const signature = await hmacSha256Hex(apiSecret, query);
  const url = `${MEXC_BASE}/api/v3/account?${query}&signature=${signature}`;
  const res = await fetchJsonSafe(url, {
    method: "GET",
    headers: { "X-MEXC-APIKEY": apiKey },
  });

  if (!res.ok) {
    return {
      ok: false,
      status: res.status || 502,
      code: "MEXC_API_ERROR",
      error: res.data?.msg || `MEXC HTTP ${res.status}`,
    };
  }

  const rawBalances = Array.isArray(res.data?.balances) ? res.data.balances : [];
  const balances = [];
  let usdtTotal = 0;
  let usdtAvail = 0;
  for (const b of rawBalances) {
    const free = Number(b.free || 0);
    const locked = Number(b.locked || 0);
    const total = free + locked;
    if (total > 0) {
      balances.push({ account: "spot", coin: b.asset, equity: total, available: free });
      if (b.asset === "USDT") {
        usdtTotal += total;
        usdtAvail += free;
      }
    }
  }

  return {
    ok: true,
    exchange: "mexc",
    mode: "real",
    status: "connected_real",
    readOnly: true,
    equityUsd: Math.round(usdtTotal * 100) / 100,
    availableUsd: Math.round(usdtAvail * 100) / 100,
    balances,
    updatedAt: new Date().toISOString(),
  };
}
