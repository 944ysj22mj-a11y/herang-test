import { getSafetyState, getRiskLimits, saveSafetyState, validateOrderSafety, utcDayKey } from "./safety.js";
import { getBybitMeta, getBybitBalance, getBybitPositions, placeBybitOrder, closeBybitPosition } from "./adapters/bybit.js";
import { getToobitMeta, getToobitBalance } from "./adapters/toobit.js";
import { getMexcMeta, getMexcBalance } from "./adapters/mexc.js";
import { getBingxMeta, getBingxBalance } from "./adapters/bingx.js";
import { getOurbitMeta, getOurbitBalance } from "./adapters/ourbit.js";

function corsHeaders(request, env) {
  const configured = String(env.ALLOWED_ORIGIN || "https://944ysj22mj-a11y.github.io").trim();
  const reqOrigin = request.headers.get("Origin") || "";
  let allow = configured;
  if (configured !== "*" && reqOrigin) {
    const allowedList = configured.split(",").map((s) => s.trim()).filter(Boolean);
    allow = allowedList.includes(reqOrigin) ? reqOrigin : allowedList[0];
  }
  return {
    "Access-Control-Allow-Origin": allow,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, X-Herang-Token",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
  };
}

function jsonResp(request, env, body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...corsHeaders(request, env),
    },
  });
}

function checkOptionalToken(request, env) {
  const required = String(env.HERANG_ACCESS_TOKEN || "").trim();
  if (!required) return true;
  const given = request.headers.get("X-Herang-Token") || "";
  return given === required;
}

function listExchanges(env) {
  return {
    bybit: getBybitMeta(env),
    toobit: getToobitMeta(env),
    mexc: getMexcMeta(env),
    bingx: getBingxMeta(env),
    ourbit: getOurbitMeta(env),
  };
}

async function readJsonBody(request) {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders(request, env) });
    }

    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";

    // 1. /health (public health & non-secret config status)
    if (path === "/health" && request.method === "GET") {
      const safety = await getSafetyState(env);
      const limits = getRiskLimits(env);
      const exchanges = listExchanges(env);
      const realAllowed = String(env.ALLOW_REAL_TRADING || "false").toLowerCase() === "true";
      const today = utcDayKey();
      return jsonResp(request, env, {
        ok: true,
        service: "herang-trade-backend",
        version: "1.0.0",
        serverTime: new Date().toISOString(),
        realTradingEnabled: realAllowed,
        emergencyStop: safety.emergencyStop,
        testnetOrderPassed: safety.testnetOrderPassed,
        kvPersistent: safety.persistent,
        limits,
        todayPnlUsd: Number(safety.dailyPnlByDay[today] || 0),
        exchanges,
      });
    }

    // Optional extra header token check for all account/trade routes
    if (!checkOptionalToken(request, env)) {
      return jsonResp(request, env, { ok: false, error: "Unauthorized token", code: "UNAUTHORIZED" }, 401);
    }

    // 2. /emergency-stop (POST to activate/clear emergency stop flag)
    if (path === "/emergency-stop" && request.method === "POST") {
      const body = await readJsonBody(request);
      const active = body?.active !== false;
      const safety = await getSafetyState(env);
      safety.emergencyStop = active;
      await saveSafetyState(env, safety);
      return jsonResp(request, env, {
        ok: true,
        emergencyStop: safety.emergencyStop,
        note: active
          ? "توقف فوری در سرور فعال شد — ثبت سفارش جدید مسدود است."
          : "فلگ توقف فوری سرور غیرفعال شد (اگر متغیر EMERGENCY_STOP=true باشد، باید آن را از داشبورد Cloudflare تغییر دهید).",
      });
    }

    // 3. /balance?exchange=bybit&mode=testnet|real|auto
    if (path === "/balance" && request.method === "GET") {
      const exchange = (url.searchParams.get("exchange") || "bybit").toLowerCase();
      const mode = (url.searchParams.get("mode") || "auto").toLowerCase();

      if (exchange === "bybit") {
        const meta = getBybitMeta(env);
        const chosenMode = mode === "real" ? "real" : mode === "testnet" ? "testnet" : meta.hasTestnetKeys ? "testnet" : "real";
        const res = await getBybitBalance(env, chosenMode);
        return jsonResp(request, env, res, res.ok ? 200 : res.status || 400);
      }
      if (exchange === "toobit") {
        const res = await getToobitBalance(env);
        return jsonResp(request, env, res, res.ok ? 200 : res.status || 400);
      }
      if (exchange === "mexc") {
        const res = await getMexcBalance(env);
        return jsonResp(request, env, res, res.ok ? 200 : res.status || 400);
      }
      if (exchange === "bingx") {
        const res = await getBingxBalance(env, mode);
        return jsonResp(request, env, res, res.ok ? 200 : res.status || 400);
      }
      if (exchange === "ourbit") {
        const res = await getOurbitBalance();
        return jsonResp(request, env, res, res.status || 501);
      }
      return jsonResp(request, env, { ok: false, error: `Unknown exchange: ${exchange}`, code: "UNKNOWN_EXCHANGE" }, 400);
    }

    // 4. /positions?exchange=bybit&mode=testnet|real
    if (path === "/positions" && request.method === "GET") {
      const exchange = (url.searchParams.get("exchange") || "bybit").toLowerCase();
      const mode = (url.searchParams.get("mode") || "testnet").toLowerCase();
      const symbol = (url.searchParams.get("symbol") || "").toUpperCase();
      if (exchange !== "bybit") {
        return jsonResp(request, env, {
          ok: false,
          code: "POSITIONS_READ_ONLY_DISABLED",
          error: `دریافت پوزیشن فقط برای Bybit فعال است (${exchange} در حالت Read-Only موجودی یا بدون مستندات است).`,
        }, 403);
      }
      const res = await getBybitPositions(env, mode === "real" ? "real" : "testnet", "linear", symbol);
      return jsonResp(request, env, res, res.ok ? 200 : res.status || 400);
    }

    // 5. /test-order (TESTNET ONLY — strictly routes to Bybit Testnet, never mainnet!)
    if (path === "/test-order" && request.method === "POST") {
      const body = await readJsonBody(request);
      if (!body) return jsonResp(request, env, { ok: false, error: "Invalid JSON body", code: "BAD_JSON" }, 400);

      const exchange = String(body.exchange || "bybit").toLowerCase();
      if (exchange !== "bybit") {
        return jsonResp(request, env, {
          ok: false,
          code: "TESTNET_UNAVAILABLE",
          error: `سفارش تستی (Testnet) در حال حاضر فقط برای Bybit پشتیبانی می‌شود (${exchange} محیط تست‌نت سفارش‌گذاری فعال ندارد).`,
        }, 403);
      }

      const bal = await getBybitBalance(env, "testnet");
      if (!bal.ok) return jsonResp(request, env, bal, bal.status || 400);
      const posRes = await getBybitPositions(env, "testnet");
      const openCount = posRes.ok ? posRes.positions.length : 0;

      const check = await validateOrderSafety(env, body, bal.equityUsd, openCount, { isTestnet: true });
      if (!check.ok) {
        return jsonResp(request, env, { ok: false, code: check.code, error: check.message }, check.status);
      }

      const orderRes = await placeBybitOrder(env, "testnet", check, body.orderType || "Market");
      if (orderRes.ok) {
        const safety = await getSafetyState(env);
        safety.testnetOrderPassed = true;
        await saveSafetyState(env, safety);
      }
      return jsonResp(request, env, orderRes, orderRes.ok ? 200 : orderRes.status || 400);
    }

    // 6. /order (Live/Testnet gated order — enforces SL, max risk, daily loss, emergency stop, max 1 open)
    if (path === "/order" && request.method === "POST") {
      const body = await readJsonBody(request);
      if (!body) return jsonResp(request, env, { ok: false, error: "Invalid JSON body", code: "BAD_JSON" }, 400);

      const exchange = String(body.exchange || "bybit").toLowerCase();
      const mode = String(body.mode || "testnet").toLowerCase();
      if (exchange !== "bybit") {
        return jsonResp(request, env, {
          ok: false,
          code: "TRADING_DISABLED_READ_ONLY",
          error: `معامله روی ${exchange} غیرفعال است (فعلاً فقط خواندن موجودی یا بدون مستندات رسمی).`,
        }, 403);
      }

      if (mode === "real" && String(env.ALLOW_REAL_TRADING || "false").toLowerCase() !== "true") {
        return jsonResp(request, env, {
          ok: false,
          code: "REAL_TRADING_DISABLED",
          error: "متغیر ALLOW_REAL_TRADING روی سرور false است — ابتدا در Testnet تست کنید و سپس در Cloudflare فعال کنید.",
        }, 403);
      }

      const targetMode = mode === "real" ? "real" : "testnet";
      const bal = await getBybitBalance(env, targetMode);
      if (!bal.ok) return jsonResp(request, env, bal, bal.status || 400);
      const posRes = await getBybitPositions(env, targetMode);
      if (!posRes.ok) return jsonResp(request, env, posRes, posRes.status || 400);

      const check = await validateOrderSafety(env, body, bal.equityUsd, posRes.positions.length, {
        isTestnet: targetMode !== "real",
      });
      if (!check.ok) {
        return jsonResp(request, env, { ok: false, code: check.code, error: check.message }, check.status);
      }

      const orderRes = await placeBybitOrder(env, targetMode, check, body.orderType || "Market");
      return jsonResp(request, env, orderRes, orderRes.ok ? 200 : orderRes.status || 400);
    }

    // 7. /close (Close open Bybit position)
    if (path === "/close" && request.method === "POST") {
      const body = await readJsonBody(request);
      if (!body) return jsonResp(request, env, { ok: false, error: "Invalid JSON body", code: "BAD_JSON" }, 400);

      const exchange = String(body.exchange || "bybit").toLowerCase();
      const mode = String(body.mode || "testnet").toLowerCase() === "real" ? "real" : "testnet";
      if (exchange !== "bybit") {
        return jsonResp(request, env, {
          ok: false,
          code: "TRADING_DISABLED_READ_ONLY",
          error: `بستن پوزیشن فقط برای Bybit فعال است (${exchange} غیرفعال).`,
        }, 403);
      }

      const symbol = String(body.symbol || "").toUpperCase();
      const side = String(body.side || "").toUpperCase();
      const qty = Number(body.qty);
      if (!symbol || (side !== "BUY" && side !== "SELL") || !Number.isFinite(qty) || qty <= 0) {
        return jsonResp(request, env, {
          ok: false,
          code: "INVALID_CLOSE_PARAMS",
          error: "symbol, side (BUY/SELL) و qty معتبر الزامی است.",
        }, 400);
      }

      const closeRes = await closeBybitPosition(env, mode, symbol, side, qty);
      return jsonResp(request, env, closeRes, closeRes.ok ? 200 : closeRes.status || 400);
    }

    return jsonResp(request, env, {
      ok: false,
      code: "NOT_FOUND",
      error: `Route not found: ${request.method} ${path}`,
      endpoints: ["/health", "/balance?exchange=bybit", "/positions?exchange=bybit", "/test-order", "/order", "/close", "/emergency-stop"],
    }, 404);
  },
};
