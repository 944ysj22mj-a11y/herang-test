import { buildQueryString, fetchJsonSafe, hmacSha256Hex } from "../crypto.js";

const BINGX_MAINNET = "https://open-api.bingx.com";
const BINGX_VST_DEMO = "https://open-api-vst.bingx.com";

export function getBingxMeta(env) {
  const configured = Boolean(env.BINGX_API_KEY && env.BINGX_API_SECRET);
  const useVst = String(env.BINGX_USE_VST || "false").toLowerCase() === "true";
  return {
    id: "bingx",
    name: "BingX",
    nameFa: "بینگ‌ایکس",
    configured,
    hasTestnetKeys: configured && useVst,
    hasRealKeys: configured && !useVst,
    supportsTestnet: true, // VST demo for USDT-M Swap only
    tradingEnabled: false,
    readOnly: true,
    docsStatus: "official_swap_read_only",
    noteFa: "BingX دارای دمو VST برای فیوچرز USDT-M است (open-api-vst.bingx.com). در این فاز فقط خواندن موجودی (Read-Only) فعال است و معامله پس از تست فعال می‌شود.",
  };
}

export async function getBingxBalance(env, mode = "auto") {
  const apiKey = env.BINGX_API_KEY;
  const apiSecret = env.BINGX_API_SECRET;
  if (!apiKey || !apiSecret) {
    return {
      ok: false,
      status: 400,
      code: "KEYS_NOT_CONFIGURED",
      error: "کلیدهای BINGX_API_KEY / BINGX_API_SECRET روی سرور تنظیم نشده‌اند.",
    };
  }

  const useVst = mode === "testnet" || (mode === "auto" && String(env.BINGX_USE_VST || "false").toLowerCase() === "true");
  const baseUrl = useVst ? BINGX_VST_DEMO : BINGX_MAINNET;

  // Official BingX rule: sort params in ascending ASCII order, do NOT URL-encode before HMAC-SHA256
  const query = buildQueryString({ timestamp: Date.now() }, { sort: true });
  const signature = await hmacSha256Hex(apiSecret, query);
  const url = `${baseUrl}/openApi/swap/v3/user/balance?${query}&signature=${signature}`;
  const res = await fetchJsonSafe(url, {
    method: "GET",
    headers: { "X-BX-APIKEY": apiKey },
  });

  if (!res.ok || (res.data?.code !== undefined && res.data.code !== 0)) {
    return {
      ok: false,
      status: res.status || 502,
      code: "BINGX_API_ERROR",
      error: res.data?.msg || `BingX HTTP ${res.status}`,
    };
  }

  const rows = Array.isArray(res.data?.data) ? res.data.data : res.data?.data ? [res.data.data] : [];
  const balances = [];
  let equityUsd = 0;
  let availableUsd = 0;
  for (const r of rows) {
    const asset = r.asset || (useVst ? "VST" : "USDT");
    const eq = Number(r.equity ?? r.balance ?? 0);
    const av = Number(r.availableMargin ?? r.balance ?? 0);
    if (eq > 0 || av > 0) {
      balances.push({ account: useVst ? "swap_vst_demo" : "swap", coin: asset, equity: eq, available: av });
      if (asset === "USDT" || asset === "USDC" || asset === "VST") {
        equityUsd += eq;
        availableUsd += av;
      }
    }
  }

  return {
    ok: true,
    exchange: "bingx",
    mode: useVst ? "testnet" : "real",
    status: useVst ? "connected_testnet" : "connected_real",
    readOnly: true,
    equityUsd: Math.round(equityUsd * 100) / 100,
    availableUsd: Math.round(availableUsd * 100) / 100,
    balances,
    updatedAt: new Date().toISOString(),
  };
}
