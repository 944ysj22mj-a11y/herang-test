const HARD_MAX_RISK_PCT = 1.0;

// In-memory fallback when Cloudflare KV (`HERANG_STATE`) is not yet bound
const memoryState = {
  emergencyStop: false,
  dailyPnlByDay: {},
  testnetOrderPassed: false,
};

export function utcDayKey(date = new Date()) {
  return date.toISOString().slice(0, 10);
}

export async function getSafetyState(env) {
  const envStop = String(env.EMERGENCY_STOP || "false").toLowerCase() === "true";
  if (env.HERANG_STATE && typeof env.HERANG_STATE.get === "function") {
    try {
      const raw = await env.HERANG_STATE.get("herang_safety_v1");
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          emergencyStop: envStop || Boolean(parsed.emergencyStop),
          dailyPnlByDay: parsed.dailyPnlByDay || {},
          testnetOrderPassed: Boolean(parsed.testnetOrderPassed),
          persistent: true,
        };
      }
    } catch {
      // Fall back to memory
    }
  }
  return {
    emergencyStop: envStop || memoryState.emergencyStop,
    dailyPnlByDay: { ...memoryState.dailyPnlByDay },
    testnetOrderPassed: memoryState.testnetOrderPassed,
    persistent: Boolean(env.HERANG_STATE),
  };
}

export async function saveSafetyState(env, next) {
  memoryState.emergencyStop = Boolean(next.emergencyStop);
  memoryState.dailyPnlByDay = { ...(next.dailyPnlByDay || {}) };
  memoryState.testnetOrderPassed = Boolean(next.testnetOrderPassed);
  if (env.HERANG_STATE && typeof env.HERANG_STATE.put === "function") {
    await env.HERANG_STATE.put("herang_safety_v1", JSON.stringify({
      emergencyStop: memoryState.emergencyStop,
      dailyPnlByDay: memoryState.dailyPnlByDay,
      testnetOrderPassed: memoryState.testnetOrderPassed,
    }));
  }
}

export function getRiskLimits(env) {
  const maxRiskRaw = Number(env.MAX_RISK_PCT ?? 0.5);
  const maxRiskPct = Number.isFinite(maxRiskRaw) && maxRiskRaw > 0
    ? Math.min(maxRiskRaw, HARD_MAX_RISK_PCT)
    : 0.5;
  const dailyLossRaw = Number(env.DAILY_LOSS_LIMIT_PCT ?? 2.0);
  const dailyLossLimitPct = Number.isFinite(dailyLossRaw) && dailyLossRaw > 0
    ? Math.min(dailyLossRaw, 10)
    : 2.0;
  return { maxRiskPct, dailyLossLimitPct };
}

/**
 * Mandatory safety checks enforced before EVERY order (/test-order and /order).
 * Returns { ok: true, riskUsd, qty } or { ok: false, status, code, message }.
 */
export async function validateOrderSafety(env, order, accountEquityUsd, openPositionsCount = 0, { isTestnet = false } = {}) {
  const state = await getSafetyState(env);
  if (state.emergencyStop) {
    return {
      ok: false,
      status: 423,
      code: "EMERGENCY_STOP_ACTIVE",
      message: "توقف فوری فعال است — ثبت سفارش مسدود شد / Emergency stop active",
    };
  }

  const symbol = String(order?.symbol || "").trim().toUpperCase();
  const side = String(order?.side || "").trim().toUpperCase();
  const entry = Number(order?.entryPrice ?? order?.price);
  const stopLoss = Number(order?.stopLoss);
  const takeProfit = order?.takeProfit !== undefined && order?.takeProfit !== null ? Number(order.takeProfit) : null;
  const requestedQty = Number(order?.qty);
  const { maxRiskPct, dailyLossLimitPct } = getRiskLimits(env);
  const requestedRiskPct = order?.riskPct !== undefined ? Number(order.riskPct) : maxRiskPct;

  if (!/^[A-Z0-9]{5,20}$/.test(symbol)) {
    return { ok: false, status: 400, code: "INVALID_SYMBOL", message: "نماد نامعتبر است / Invalid symbol" };
  }
  if (side !== "BUY" && side !== "SELL") {
    return { ok: false, status: 400, code: "INVALID_SIDE", message: "جهت معامله باید BUY یا SELL باشد / Side must be BUY or SELL" };
  }
  if (!Number.isFinite(entry) || entry <= 0) {
    return { ok: false, status: 400, code: "INVALID_ENTRY", message: "قیمت ورود الزامی است / Valid entryPrice is required" };
  }
  if (!Number.isFinite(stopLoss) || stopLoss <= 0) {
    return { ok: false, status: 400, code: "STOP_LOSS_REQUIRED", message: "حد ضرر (Stop Loss) الزامی است — بدون SL معامله مجاز نیست" };
  }
  if (side === "BUY" && stopLoss >= entry) {
    return { ok: false, status: 400, code: "INVALID_SL_SIDE", message: "برای BUY حد ضرر باید پایین‌تر از قیمت ورود باشد" };
  }
  if (side === "SELL" && stopLoss <= entry) {
    return { ok: false, status: 400, code: "INVALID_SL_SIDE", message: "برای SELL حد ضرر باید بالاتر از قیمت ورود باشد" };
  }
  if (takeProfit !== null && (!Number.isFinite(takeProfit) || takeProfit <= 0)) {
    return { ok: false, status: 400, code: "INVALID_TP", message: "حد سود نامعتبر است / Invalid takeProfit" };
  }
  if (!Number.isFinite(requestedRiskPct) || requestedRiskPct <= 0 || requestedRiskPct > maxRiskPct) {
    return {
      ok: false,
      status: 400,
      code: "RISK_LIMIT_EXCEEDED",
      message: `ریسک درخواستی (${requestedRiskPct}%) بیشتر از سقف مجاز (${maxRiskPct}%) است`,
    };
  }

  // Max 1 open position on live orders
  if (!isTestnet && openPositionsCount >= 1) {
    return {
      ok: false,
      status: 409,
      code: "MAX_OPEN_POSITIONS",
      message: "حداکثر ۱ معامله باز مجاز است / Max 1 open trade enforced",
    };
  }

  const equity = Number(accountEquityUsd);
  if (!Number.isFinite(equity) || equity <= 0) {
    return {
      ok: false,
      status: 400,
      code: "NO_EQUITY",
      message: "موجودی معتبر از صرافی دریافت نشد / Valid account equity required",
    };
  }

  const today = utcDayKey();
  const todayPnl = Number(state.dailyPnlByDay[today] || 0);
  const dailyLossCap = equity * (dailyLossLimitPct / 100);
  if (todayPnl <= -dailyLossCap) {
    return {
      ok: false,
      status: 403,
      code: "DAILY_LOSS_LIMIT_REACHED",
      message: `سقف ضرر روزانه (-$${dailyLossCap.toFixed(2)}) پر شده است / Daily loss limit reached`,
    };
  }

  const stopDist = Math.abs(entry - stopLoss);
  const maxAllowedRiskUsd = equity * (requestedRiskPct / 100);
  const safeQty = Number.isFinite(requestedQty) && requestedQty > 0
    ? Math.min(requestedQty, maxAllowedRiskUsd / stopDist)
    : maxAllowedRiskUsd / stopDist;
  const riskUsd = safeQty * stopDist;

  if (riskUsd > maxAllowedRiskUsd * 1.01) {
    return {
      ok: false,
      status: 400,
      code: "RISK_USD_EXCEEDED",
      message: `ریسک دلاری ($${riskUsd.toFixed(2)}) بیشتر از سقف مجاز ($${maxAllowedRiskUsd.toFixed(2)}) است`,
    };
  }

  return {
    ok: true,
    symbol,
    side,
    entry,
    stopLoss,
    takeProfit,
    riskPct: requestedRiskPct,
    riskUsd: Math.round(riskUsd * 100) / 100,
    maxAllowedRiskUsd: Math.round(maxAllowedRiskUsd * 100) / 100,
    qty: Number(safeQty.toFixed(6)),
    limits: { maxRiskPct, dailyLossLimitPct, dailyLossCap: Math.round(dailyLossCap * 100) / 100 },
  };
}
