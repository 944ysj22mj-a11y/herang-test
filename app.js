(() => {
  "use strict";

  const TIME_ZONE = "Asia/Dubai";
  const GOLD_API_URL = "https://api.gold-api.com/price/XAU";
  const GOLD_POLL_MS = 5000;
  const GOLD_TIMEOUT_MS = 4500;
  const MARKET_CLOSED_UNCHANGED_FETCHES = 3;

  const PAPER_INITIAL_BALANCE = 360;
  const REAL_MODE_REQUIRED_TRADES = 30;
  const XAU_LOT_OUNCES = 100;
  const TP1_R = 1.5;
  const TP2_R = 2.5;
  const MAX_CANDLES_PER_TF = 160;
  const MAX_VISIBLE_CANDLES = 40;
  const MIN_CHART_CANDLES = 5;
  const MAX_JOURNAL = 200;
  const MAX_SIGNALS = 100;
  const MAX_ALERT_HISTORY = 100;

  const TIMEFRAMES = {
    "1m": 60 * 1000,
    "5m": 5 * 60 * 1000,
    "15m": 15 * 60 * 1000,
    "1h": 60 * 60 * 1000,
  };

  const KEYS = {
    FORMAT: "herang_clock_format",
    RECORD: "herang_last_record",
    ALERT: "herang_price_alert",
    ALERT_HISTORY: "herang_alert_history",
    CANDLES_TF: "herang_candles_tf_v1",
    LEGACY_CANDLES: "herang_ap_candles",
    AP_ENABLED: "herang_ap_enabled",
    BALANCE: "herang_ap_balance",
    OPEN_TRADE: "herang_ap_open_trade",
    JOURNAL: "herang_ap_journal",
    LAST_SIG_CANDLE: "herang_ap_last_signal_candle",
    SIGNALS: "herang_signal_history_v1",
    SETTINGS: "herang_settings_v1",
  };

  const $ = (id) => document.getElementById(id);

  // Formatters
  const fmtUSD = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  const fmtTime24 = new Intl.DateTimeFormat("en-GB", {
    timeZone: TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });

  const fmtTime12 = new Intl.DateTimeFormat("en-US", {
    timeZone: TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });

  const fmtDateEn = new Intl.DateTimeFormat("en-GB", {
    timeZone: TIME_ZONE,
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  const fmtDateFa = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
    timeZone: TIME_ZONE,
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  const fmtIsoDay = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });

  // Safe storage helpers
  function loadJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return parsed ?? fallback;
    } catch {
      return fallback;
    }
  }

  function saveJSON(key, val) {
    try {
      if (val === null || val === undefined) localStorage.removeItem(key);
      else localStorage.setItem(key, JSON.stringify(val));
    } catch {
      // Ignore quota/private mode errors
    }
  }

  // Runtime state
  let settings = {
    riskPct: 0.5,
    maxDailyLossPct: 2,
    timeframe: "1m",
    lang: "bi",
    clock24: true,
    soundEnabled: true,
    signalAlerts: true,
    tradeAlerts: true,
  };

  let candlesByTf = { "1m": [], "5m": [], "15m": [], "1h": [] };
  let previousGoldPrice = null;
  let lastGoldPrice = null;
  let lastGoldFetchedAt = null;
  let unchangedFetchCount = 0;
  let marketStatus = "unknown"; // unknown | checking | open | closed
  let isFetchingGold = false;
  let goldPollTimer = null;
  let goldFlashTimer = null;
  let tickTimer = null;
  let lastDateKey = "";

  let currentAlert = null;
  let alertDirection = "above";
  let alertHistory = [];
  let audioCtx = null;

  let autopilotEnabled = false;
  let emergencyStopped = false;
  let dailyLossHaltedDay = null;
  let paperBalance = PAPER_INITIAL_BALANCE;
  let openTrade = null;
  let journal = [];
  let signalHistory = [];
  let lastSignalKey = null;
  let activeTab = "market";
  let activeMode = "paper";

  let resetArmed = false;
  let resetTimer = null;

  // Time formatting helpers
  function getTimeParts(date, is24) {
    const map = {};
    for (const part of (is24 ? fmtTime24 : fmtTime12).formatToParts(date)) {
      map[part.type] = part.value;
    }
    return map;
  }

  function formatDubaiTime(date, withSec = true) {
    const p = getTimeParts(date, settings.clock24);
    const period = !settings.clock24 && p.dayPeriod ? ` ${p.dayPeriod.toUpperCase()}` : "";
    return withSec
      ? `${p.hour}:${p.minute}:${p.second}${period}`
      : `${p.hour}:${p.minute}${period}`;
  }

  function formatDubaiDateFa(date) {
    const p = {};
    for (const part of fmtDateFa.formatToParts(date)) p[part.type] = part.value;
    return `${p.weekday}، ${p.day} ${p.month} ${p.year}`;
  }

  function formatSignedUSD(val) {
    const r = Math.round(val * 100) / 100;
    return `${r >= 0 ? "+" : "-"}${fmtUSD.format(Math.abs(r))}`;
  }

  function formatPriceNum(val) {
    return val.toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }

  // Load persisted state cleanly
  function initState() {
    const savedSettings = loadJSON(KEYS.SETTINGS, null);
    if (savedSettings && typeof savedSettings === "object") {
      if ([0.25, 0.5, 1].includes(Number(savedSettings.riskPct))) {
        settings.riskPct = Number(savedSettings.riskPct);
      }
      if ([1, 2, 3, 5].includes(Number(savedSettings.maxDailyLossPct))) {
        settings.maxDailyLossPct = Number(savedSettings.maxDailyLossPct);
      }
      if (TIMEFRAMES[savedSettings.timeframe]) {
        settings.timeframe = savedSettings.timeframe;
      }
      if (["bi", "fa", "en"].includes(savedSettings.lang)) {
        settings.lang = savedSettings.lang;
      }
      if (typeof savedSettings.clock24 === "boolean") settings.clock24 = savedSettings.clock24;
      if (typeof savedSettings.soundEnabled === "boolean") settings.soundEnabled = savedSettings.soundEnabled;
      if (typeof savedSettings.signalAlerts === "boolean") settings.signalAlerts = savedSettings.signalAlerts;
      if (typeof savedSettings.tradeAlerts === "boolean") settings.tradeAlerts = savedSettings.tradeAlerts;
    } else {
      try {
        if (localStorage.getItem(KEYS.FORMAT) === "12") settings.clock24 = false;
      } catch {
        // Ignore
      }
    }

    const savedTf = loadJSON(KEYS.CANDLES_TF, null);
    if (savedTf && typeof savedTf === "object") {
      for (const tf of Object.keys(TIMEFRAMES)) {
        if (Array.isArray(savedTf[tf])) {
          candlesByTf[tf] = savedTf[tf]
            .filter((c) => c && Number.isFinite(c.t) && Number.isFinite(c.o) && Number.isFinite(c.h) && Number.isFinite(c.l) && Number.isFinite(c.c))
            .slice(-MAX_CANDLES_PER_TF);
        }
      }
    } else {
      // Migrate legacy 1m candles from earlier version
      const legacy = loadJSON(KEYS.LEGACY_CANDLES, []);
      if (Array.isArray(legacy) && legacy.length > 0) {
        candlesByTf["1m"] = legacy
          .filter((c) => c && Number.isFinite(c.t) && Number.isFinite(c.o) && Number.isFinite(c.h) && Number.isFinite(c.l) && Number.isFinite(c.c))
          .slice(-MAX_CANDLES_PER_TF);
      }
    }

    try {
      autopilotEnabled = localStorage.getItem(KEYS.AP_ENABLED) === "1";
    } catch {
      autopilotEnabled = false;
    }

    const bal = loadJSON(KEYS.BALANCE, PAPER_INITIAL_BALANCE);
    paperBalance = typeof bal === "number" && Number.isFinite(bal) && bal >= 0
      ? Math.round(bal * 100) / 100
      : PAPER_INITIAL_BALANCE;

    const savedOpen = loadJSON(KEYS.OPEN_TRADE, null);
    openTrade =
      savedOpen &&
      (savedOpen.side === "BUY" || savedOpen.side === "SELL") &&
      Number.isFinite(savedOpen.entry) &&
      Number.isFinite(savedOpen.sl) &&
      Number.isFinite(savedOpen.tp1) &&
      Number.isFinite(savedOpen.units)
        ? savedOpen
        : null;

    const savedJournal = loadJSON(KEYS.JOURNAL, []);
    journal = Array.isArray(savedJournal) ? savedJournal.slice(0, MAX_JOURNAL) : [];

    const savedSignals = loadJSON(KEYS.SIGNALS, []);
    signalHistory = Array.isArray(savedSignals) ? savedSignals.slice(0, MAX_SIGNALS) : [];

    const savedAlert = loadJSON(KEYS.ALERT, null);
    currentAlert =
      savedAlert && Number.isFinite(savedAlert.target) && savedAlert.target > 0 && (savedAlert.direction === "above" || savedAlert.direction === "below")
        ? savedAlert
        : null;

    const savedAlertHist = loadJSON(KEYS.ALERT_HISTORY, []);
    alertHistory = Array.isArray(savedAlertHist) ? savedAlertHist.slice(0, MAX_ALERT_HISTORY) : [];

    const savedSigKey = loadJSON(KEYS.LAST_SIG_CANDLE, null);
    lastSignalKey = typeof savedSigKey === "string" ? savedSigKey : null;
  }

  function persistSettings() {
    saveJSON(KEYS.SETTINGS, settings);
    try {
      localStorage.setItem(KEYS.FORMAT, settings.clock24 ? "24" : "12");
    } catch {
      // Ignore
    }
  }

  // Audio & Vibration & Global Banner
  function ensureAudio() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    try {
      if (!audioCtx) audioCtx = new AudioCtx();
      if (audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
      return audioCtx;
    } catch {
      return null;
    }
  }

  function vibratePhone() {
    if (navigator.vibrate) {
      try {
        navigator.vibrate([220, 100, 220, 100, 220, 100, 220, 100, 220]);
        return true;
      } catch {
        return false;
      }
    }
    return false;
  }

  function playBeeps(count = 5, force = false) {
    vibratePhone();
    if (!settings.soundEnabled && !force) return false;
    const ctx = ensureAudio();
    if (!ctx) return false;
    try {
      const startBase = ctx.currentTime + 0.03;
      const dur = 0.2;
      const gap = 0.14;
      for (let i = 0; i < count; i += 1) {
        const s = startBase + i * (dur + gap);
        const e = s + dur;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(i % 2 === 0 ? 880 : 1046, s);
        gain.gain.setValueAtTime(0.001, s);
        gain.gain.exponentialRampToValueAtTime(0.7, s + 0.02);
        gain.gain.setValueAtTime(0.7, e - 0.04);
        gain.gain.exponentialRampToValueAtTime(0.001, e);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(s);
        osc.stop(e + 0.02);
      }
      return true;
    } catch {
      return false;
    }
  }

  function showGlobalBanner(kind, title, detail) {
    const banner = $("global-banner");
    if (!banner) return;
    banner.className = `global-banner ${kind}`;
    $("global-banner-title").textContent = title;
    $("global-banner-detail").textContent = detail || "";
    banner.hidden = false;
  }

  function logAlertEvent(type, title, detail = "") {
    alertHistory.unshift({
      id: Date.now() + Math.random(),
      type,
      title,
      detail,
      at: new Date().toISOString(),
    });
    if (alertHistory.length > MAX_ALERT_HISTORY) {
      alertHistory = alertHistory.slice(0, MAX_ALERT_HISTORY);
    }
    saveJSON(KEYS.ALERT_HISTORY, alertHistory);
    renderAlertHistory();
  }

  // Real multi-timeframe candle aggregation (no fake data)
  function recordRealTick(price, fetchedAt) {
    const ms = fetchedAt.getTime();
    for (const [tf, dur] of Object.entries(TIMEFRAMES)) {
      const arr = candlesByTf[tf];
      const bucket = Math.floor(ms / dur) * dur;
      const last = arr[arr.length - 1];
      if (!last || last.t !== bucket) {
        arr.push({ t: bucket, o: price, h: price, l: price, c: price, ticks: 1 });
        if (arr.length > MAX_CANDLES_PER_TF) {
          candlesByTf[tf] = arr.slice(-MAX_CANDLES_PER_TF);
        }
      } else {
        last.h = Math.max(last.h, price);
        last.l = Math.min(last.l, price);
        last.c = price;
        last.ticks = (last.ticks || 1) + 1;
      }
    }
    saveJSON(KEYS.CANDLES_TF, candlesByTf);
    saveJSON(KEYS.LEGACY_CANDLES, candlesByTf["1m"].slice(-120));
  }

  // Indicators (EMA & Wilder RSI 14)
  function computeEMASeries(closes, period) {
    const out = new Array(closes.length).fill(null);
    if (closes.length < period) return out;
    let sum = 0;
    for (let i = 0; i < period; i += 1) sum += closes[i];
    let ema = sum / period;
    out[period - 1] = ema;
    const k = 2 / (period + 1);
    for (let i = period; i < closes.length; i += 1) {
      ema = closes[i] * k + ema * (1 - k);
      out[i] = ema;
    }
    return out;
  }

  function computeRSISeries(closes, period = 14) {
    const out = new Array(closes.length).fill(null);
    if (closes.length < period + 1) return out;
    let g = 0;
    let l = 0;
    for (let i = 1; i <= period; i += 1) {
      const d = closes[i] - closes[i - 1];
      if (d >= 0) g += d;
      else l += Math.abs(d);
    }
    let ag = g / period;
    let al = l / period;
    out[period] = ag === 0 && al === 0 ? 50 : al === 0 ? 100 : 100 - 100 / (1 + ag / al);
    for (let i = period + 1; i < closes.length; i += 1) {
      const d = closes[i] - closes[i - 1];
      ag = (ag * (period - 1) + (d >= 0 ? d : 0)) / period;
      al = (al * (period - 1) + (d < 0 ? Math.abs(d) : 0)) / period;
      out[i] = ag === 0 && al === 0 ? 50 : al === 0 ? 100 : 100 - 100 / (1 + ag / al);
    }
    return out;
  }

  function getTfIndicators(tf) {
    const arr = candlesByTf[tf] || [];
    const closes = arr.map((c) => c.c);
    const ema9Series = computeEMASeries(closes, 9);
    const ema21Series = computeEMASeries(closes, 21);
    const rsiSeries = computeRSISeries(closes, 14);
    const len = closes.length;
    const ema9 = len >= 9 ? ema9Series[len - 1] : null;
    const prevEma9 = len >= 10 ? ema9Series[len - 2] : null;
    const ema21 = len >= 21 ? ema21Series[len - 1] : null;
    const prevEma21 = len >= 22 ? ema21Series[len - 2] : null;
    const rsi14 = len >= 15 ? rsiSeries[len - 1] : null;
    let trend = "none";
    if (ema9 !== null && ema21 !== null && marketStatus !== "closed") {
      if (ema9 > ema21) trend = "up";
      else if (ema9 < ema21) trend = "down";
    }
    return {
      count: len,
      ema9,
      prevEma9,
      ema21,
      prevEma21,
      rsi14,
      ema9Series,
      ema21Series,
      rsiSeries,
      trend,
    };
  }

  function computeStopDistance(price, tf) {
    const arr = (candlesByTf[tf] || []).slice(-14);
    let sum = 0;
    for (const c of arr) sum += Math.max(0, c.h - c.l);
    const avgRange = arr.length > 0 ? sum / arr.length : 0;
    return Math.round(Math.max(price * 0.0015, avgRange * 1.5) * 100) / 100;
  }

  // Signal Engine (ONE clear strategy)
  // Trend filter: EMA 9 vs EMA 21 on 15m
  // Entry: Crossover EMA 9/21 on active timeframe (or 15m) with RSI 14 confirmation (BUY 50-70, SELL 30-50)
  function evaluateSignal(price) {
    const ind15 = getTfIndicators("15m");
    const indTf = getTfIndicators(settings.timeframe);
    const marketOpen = marketStatus === "open";
    const trend15Up = ind15.trend === "up";
    const trend15Down = ind15.trend === "down";
    const trend15Ready = ind15.ema9 !== null && ind15.ema21 !== null;

    const entryReady =
      indTf.ema9 !== null &&
      indTf.ema21 !== null &&
      indTf.prevEma9 !== null &&
      indTf.prevEma21 !== null &&
      indTf.rsi14 !== null;

    const crossedUp = entryReady && indTf.prevEma9 <= indTf.prevEma21 && indTf.ema9 > indTf.ema21;
    const crossedDown = entryReady && indTf.prevEma9 >= indTf.prevEma21 && indTf.ema9 < indTf.ema21;
    const rsiBuyOk = indTf.rsi14 !== null && indTf.rsi14 >= 50 && indTf.rsi14 <= 70;
    const rsiSellOk = indTf.rsi14 !== null && indTf.rsi14 >= 30 && indTf.rsi14 <= 50;

    const buySignal = marketOpen && trend15Up && crossedUp && rsiBuyOk && Number.isFinite(price);
    const sellSignal = marketOpen && trend15Down && crossedDown && rsiSellOk && Number.isFinite(price);

    let conditionsMet = 0;
    if (marketOpen) conditionsMet += 1;
    if (trend15Up || trend15Down) conditionsMet += 1;
    if ((trend15Up && crossedUp && rsiBuyOk) || (trend15Down && crossedDown && rsiSellOk)) conditionsMet += 1;

    if (buySignal || sellSignal) {
      const side = buySignal ? "BUY" : "SELL";
      const slDist = computeStopDistance(price, settings.timeframe);
      const sl = Math.round((side === "BUY" ? price - slDist : price + slDist) * 100) / 100;
      const tp1 = Math.round((side === "BUY" ? price + slDist * TP1_R : price - slDist * TP1_R) * 100) / 100;
      const tp2 = Math.round((side === "BUY" ? price + slDist * TP2_R : price - slDist * TP2_R) * 100) / 100;
      const reasonFa =
        side === "BUY"
          ? `روند 15m صعودی (EMA9 > EMA21)، تقاطع صعودی EMA روی ${settings.timeframe} و RSI=${indTf.rsi14.toFixed(1)} در محدوده خرید (50-70).`
          : `روند 15m نزولی (EMA9 < EMA21)، تقاطع نزولی EMA روی ${settings.timeframe} و RSI=${indTf.rsi14.toFixed(1)} در محدوده فروش (30-50).`;
      const arr = candlesByTf[settings.timeframe];
      const candleTime = arr.length > 0 ? arr[arr.length - 1].t : 0;

      return {
        action: side,
        conditionsMet: 3,
        marketOpen: true,
        trendReady: true,
        trend15: ind15.trend,
        entryReady: true,
        entry: Math.round(price * 100) / 100,
        sl,
        tp1,
        tp2,
        slDist,
        rr: `1:${TP1_R} / 1:${TP2_R}`,
        reasonFa,
        candleKey: `${settings.timeframe}:${candleTime}:${side}`,
        ind15,
        indTf,
      };
    }

    let reasonFa = "در انتظار تقاطع معتبر EMA9/EMA21 با تأیید RSI 14.";
    if (marketStatus === "closed") {
      reasonFa = "بازار بسته است و قیمت ثابت می‌باشد؛ هیچ سیگنال یا معامله جدیدی صادر نمی‌شود.";
    } else if (!marketOpen) {
      reasonFa = "در حال بررسی باز بودن بازار و حرکت واقعی قیمت.";
    } else if (!trend15Ready) {
      reasonFa = `در حال جمع‌آوری کندل واقعی 15m برای فیلتر روند EMA9/EMA21 (${ind15.count}/21).`;
    } else if (!entryReady) {
      reasonFa = `در حال جمع‌آوری کندل واقعی ${settings.timeframe} برای تقاطع و RSI 14 (${indTf.count}/22).`;
    } else if (ind15.trend === "none") {
      reasonFa = "روند 15m هنوز مشخص نیست (EMA9 برابر EMA21).";
    } else if (trend15Up && !crossedUp) {
      reasonFa = `روند 15m صعودی است، اما هنوز تقاطع صعودی EMA روی ${settings.timeframe} رخ نداده (RSI: ${indTf.rsi14.toFixed(1)}).`;
    } else if (trend15Down && !crossedDown) {
      reasonFa = `روند 15m نزولی است، اما هنوز تقاطع نزولی EMA روی ${settings.timeframe} رخ نداده (RSI: ${indTf.rsi14.toFixed(1)}).`;
    } else if (crossedUp && !rsiBuyOk) {
      reasonFa = `تقاطع صعودی رخ داد اما RSI=${indTf.rsi14.toFixed(1)} خارج از محدوده 50 تا 70 است.`;
    } else if (crossedDown && !rsiSellOk) {
      reasonFa = `تقاطع نزولی رخ داد اما RSI=${indTf.rsi14.toFixed(1)} خارج از محدوده 30 تا 50 است.`;
    }

    return {
      action: "WAIT",
      conditionsMet,
      marketOpen,
      trendReady: trend15Ready,
      trend15: ind15.trend,
      entryReady,
      entry: null,
      sl: null,
      tp1: null,
      tp2: null,
      slDist: null,
      rr: `1:${TP1_R} / 1:${TP2_R}`,
      reasonFa,
      candleKey: null,
      ind15,
      indTf,
    };
  }

  // Statistics calculations (Strictly from real closed trades)
  function computeStats() {
    const total = journal.length;
    let wins = 0;
    let grossWin = 0;
    let grossLoss = 0;
    let peak = PAPER_INITIAL_BALANCE;
    let maxDDPct = 0;

    // Chronological order for drawdown
    const chron = [...journal].reverse();
    let eq = PAPER_INITIAL_BALANCE;
    const curve = [PAPER_INITIAL_BALANCE];
    for (const t of chron) {
      const p = Number(t.pnl) || 0;
      eq = Math.round((eq + p) * 100) / 100;
      curve.push(eq);
      if (eq > peak) peak = eq;
      const dd = peak > 0 ? ((peak - eq) / peak) * 100 : 0;
      if (dd > maxDDPct) maxDDPct = dd;
      if (p > 0) {
        wins += 1;
        grossWin += p;
      } else if (p < 0) {
        grossLoss += Math.abs(p);
      }
    }

    const winRate = total > 0 ? (wins / total) * 100 : null;
    const profitFactor = grossLoss > 0 ? grossWin / grossLoss : grossWin > 0 ? Infinity : null;

    const nowMs = Date.now();
    const weekAgoMs = nowMs - 7 * 24 * 60 * 60 * 1000;
    const todayKey = fmtIsoDay.format(new Date(nowMs));
    let weeklyTrades = 0;
    let weeklyPnl = 0;
    let todayPnl = 0;

    for (const t of journal) {
      const closedMs = Date.parse(t.closedAt || "");
      const pnl = Number(t.pnl) || 0;
      if (Number.isFinite(closedMs)) {
        if (closedMs >= weekAgoMs) {
          weeklyTrades += 1;
          weeklyPnl += pnl;
        }
        if (fmtIsoDay.format(new Date(closedMs)) === todayKey) {
          todayPnl += pnl;
        }
      }
    }

    return {
      total,
      wins,
      winRate,
      profitFactor,
      maxDDPct,
      weeklyTrades,
      weeklyPnl: Math.round(weeklyPnl * 100) / 100,
      todayPnl: Math.round(todayPnl * 100) / 100,
      curve,
      todayKey,
    };
  }

  // Risk & Position Size Calculator
  function calculatePositionSize(balance, riskPct, entry, sl) {
    if (!Number.isFinite(balance) || balance <= 0) return { error: "موجودی نامعتبر / Invalid balance" };
    if (!Number.isFinite(riskPct) || riskPct <= 0) return { error: "درصد ریسک نامعتبر / Invalid risk %" };
    if (!Number.isFinite(entry) || entry <= 0) return { error: "قیمت ورود نامعتبر / Invalid entry" };
    if (!Number.isFinite(sl) || sl <= 0) return { error: "حد ضرر الزامی است / Stop Loss required" };
    const dist = Math.abs(entry - sl);
    if (dist < 0.01) return { error: "حد ضرر نباید برابر ورود باشد / SL cannot equal Entry" };

    const maxLoss = balance * (riskPct / 100);
    const ounces = maxLoss / dist;
    const lots = ounces / XAU_LOT_OUNCES;
    const isBuy = entry > sl;
    const tp1 = isBuy ? entry + dist * TP1_R : entry - dist * TP1_R;
    const tp2 = isBuy ? entry + dist * TP2_R : entry - dist * TP2_R;

    return {
      error: null,
      maxLoss,
      ounces,
      lots,
      dist,
      tp1,
      tp2,
    };
  }

  // Paper Trade Execution & Daily Loss Guard
  function openPaperTradeFromSignal(sig, fetchedAt) {
    if (openTrade || marketStatus !== "open" || !sig || sig.action === "WAIT") return;
    if (!Number.isFinite(sig.sl) || Math.abs(sig.entry - sig.sl) < 0.01) return; // Never open without SL

    const stats = computeStats();
    const dailyLimitDollars = Math.round(paperBalance * (settings.maxDailyLossPct / 100) * 100) / 100;
    if (stats.todayPnl <= -dailyLimitDollars) {
      haltForDailyLoss(stats.todayPnl, dailyLimitDollars, stats.todayKey);
      return;
    }

    const riskAmount = Math.round(paperBalance * (settings.riskPct / 100) * 100) / 100;
    const slDist = Math.abs(sig.entry - sig.sl);
    const units = riskAmount / slDist;

    const arr = candlesByTf[settings.timeframe] || candlesByTf["1m"];
    const entryCandleTime = arr.length > 0 ? arr[arr.length - 1].t : Math.floor(fetchedAt.getTime() / TIMEFRAMES[settings.timeframe]) * TIMEFRAMES[settings.timeframe];

    openTrade = {
      id: Date.now(),
      side: sig.action,
      entry: sig.entry,
      sl: sig.sl,
      tp1: sig.tp1,
      tp2: sig.tp2,
      units,
      riskAmount,
      reasonFa: sig.reasonFa,
      timeframe: settings.timeframe,
      openedAt: fetchedAt.toISOString(),
      entryCandleTime,
      hitTp1: false,
    };

    lastSignalKey = sig.candleKey;
    saveJSON(KEYS.LAST_SIG_CANDLE, lastSignalKey);
    saveJSON(KEYS.OPEN_TRADE, openTrade);

    if (settings.tradeAlerts) {
      playBeeps(3);
      showGlobalBanner(
        sig.action === "BUY" ? "green" : "red",
        `معامله مجازی باز شد / Paper ${sig.action} Opened`,
        `Entry ${fmtUSD.format(openTrade.entry)} · SL ${fmtUSD.format(openTrade.sl)} · TP1 ${fmtUSD.format(openTrade.tp1)}`
      );
    }
    logAlertEvent("trade", `معامله ${sig.action} باز شد / Opened ${sig.action}`, `Entry ${fmtUSD.format(openTrade.entry)} | SL ${fmtUSD.format(openTrade.sl)}`);
  }

  function closePaperTrade(exitPrice, reason, closedAt) {
    if (!openTrade) return;
    const rawPnl =
      openTrade.side === "BUY"
        ? (exitPrice - openTrade.entry) * openTrade.units
        : (openTrade.entry - exitPrice) * openTrade.units;
    const pnl = Math.round(rawPnl * 100) / 100;

    paperBalance = Math.max(0, Math.round((paperBalance + pnl) * 100) / 100);

    journal.unshift({
      id: openTrade.id || Date.now(),
      side: openTrade.side,
      entry: openTrade.entry,
      exit: Math.round(exitPrice * 100) / 100,
      tp1: openTrade.tp1,
      tp2: openTrade.tp2,
      sl: openTrade.sl,
      pnl,
      reason,
      entryReason: openTrade.reasonFa || "",
      openedAt: openTrade.openedAt,
      closedAt: closedAt.toISOString(),
      balanceAfter: paperBalance,
    });
    if (journal.length > MAX_JOURNAL) journal = journal.slice(0, MAX_JOURNAL);

    const closedSide = openTrade.side;
    openTrade = null;
    saveJSON(KEYS.OPEN_TRADE, null);
    saveJSON(KEYS.BALANCE, paperBalance);
    saveJSON(KEYS.JOURNAL, journal);

    if (settings.tradeAlerts) {
      playBeeps(3);
      showGlobalBanner(
        pnl >= 0 ? "green" : "red",
        `معامله ${closedSide} بسته شد / Closed (${reason})`,
        `${formatSignedUSD(pnl)} · Balance ${fmtUSD.format(paperBalance)}`
      );
    }
    logAlertEvent("trade", `معامله ${closedSide} بسته شد (${reason})`, `${formatSignedUSD(pnl)} | Exit ${fmtUSD.format(exitPrice)}`);

    // Check daily loss limit after close
    const stats = computeStats();
    const dailyLimitDollars = Math.round(paperBalance * (settings.maxDailyLossPct / 100) * 100) / 100;
    if (stats.todayPnl <= -dailyLimitDollars) {
      haltForDailyLoss(stats.todayPnl, dailyLimitDollars, stats.todayKey);
    }
  }

  function haltForDailyLoss(todayPnl, limitDollars, todayKey) {
    autopilotEnabled = false;
    dailyLossHaltedDay = todayKey;
    try {
      localStorage.setItem(KEYS.AP_ENABLED, "0");
    } catch {
      // Ignore
    }
    playBeeps(5);
    showGlobalBanner(
      "red",
      "سقف ضرر روزانه پر شد — اتوپایلوت متوقف شد / Daily Loss Limit Hit",
      `Today ${formatSignedUSD(todayPnl)} ≤ -${fmtUSD.format(limitDollars)}`
    );
    logAlertEvent("risk", "سقف ضرر روزانه / Daily Loss Limit Hit", `Today ${formatSignedUSD(todayPnl)} (Limit -${fmtUSD.format(limitDollars)})`);
  }

  function recordSignalAndUpdateOutcomes(sig, price, fetchedAt) {
    // Update open signals first
    let changed = false;
    for (const s of signalHistory) {
      if (s.status !== "Open") continue;
      if (s.side === "BUY") {
        if (price >= s.tp2) { s.status = "Hit TP2"; s.result = "win"; s.closedAt = fetchedAt.toISOString(); changed = true; }
        else if (price >= s.tp1) { s.status = "Hit TP1"; s.result = "win"; s.closedAt = fetchedAt.toISOString(); changed = true; }
        else if (price <= s.sl) { s.status = "Hit SL"; s.result = "loss"; s.closedAt = fetchedAt.toISOString(); changed = true; }
      } else {
        if (price <= s.tp2) { s.status = "Hit TP2"; s.result = "win"; s.closedAt = fetchedAt.toISOString(); changed = true; }
        else if (price <= s.tp1) { s.status = "Hit TP1"; s.result = "win"; s.closedAt = fetchedAt.toISOString(); changed = true; }
        else if (price >= s.sl) { s.status = "Hit SL"; s.result = "loss"; s.closedAt = fetchedAt.toISOString(); changed = true; }
      }
    }

    if (sig.action !== "WAIT" && sig.candleKey && !signalHistory.some((s) => s.candleKey === sig.candleKey)) {
      signalHistory.unshift({
        id: Date.now(),
        candleKey: sig.candleKey,
        side: sig.action,
        entry: sig.entry,
        sl: sig.sl,
        tp1: sig.tp1,
        tp2: sig.tp2,
        reasonFa: sig.reasonFa,
        timeframe: settings.timeframe,
        at: fetchedAt.toISOString(),
        status: "Open",
        result: null,
        closedAt: null,
      });
      if (signalHistory.length > MAX_SIGNALS) signalHistory = signalHistory.slice(0, MAX_SIGNALS);
      changed = true;

      if (settings.signalAlerts) {
        playBeeps(3);
        showGlobalBanner(
          sig.action === "BUY" ? "green" : "red",
          `سیگنال جدید: ${sig.action === "BUY" ? "خرید BUY" : "فروش SELL"}`,
          `Entry ${fmtUSD.format(sig.entry)} · SL ${fmtUSD.format(sig.sl)} · TP1 ${fmtUSD.format(sig.tp1)}`
        );
      }
      logAlertEvent("signal", `سیگنال ${sig.action} صادر شد`, `Entry ${fmtUSD.format(sig.entry)} | ${settings.timeframe}`);
    }

    if (changed) saveJSON(KEYS.SIGNALS, signalHistory);
  }

  // Price alert check
  function checkPriceAlert(price, fetchedAt) {
    if (!currentAlert || currentAlert.triggered) return;
    const hit = currentAlert.direction === "above" ? price >= currentAlert.target : price <= currentAlert.target;
    if (hit) {
      currentAlert = {
        ...currentAlert,
        triggered: true,
        triggeredAt: fetchedAt.toISOString(),
        triggeredPrice: price,
      };
      saveJSON(KEYS.ALERT, currentAlert);
      playBeeps(5);
      showGlobalBanner(
        currentAlert.direction,
        "آلارم قیمت فعال شد / Price Alert Triggered",
        `XAU/USD ${fmtUSD.format(price)} ${currentAlert.direction === "above" ? "≥" : "≤"} ${fmtUSD.format(currentAlert.target)}`
      );
      logAlertEvent("price", "آلارم قیمت فعال شد / Price Alert", `XAU/USD ${fmtUSD.format(price)} (Target ${fmtUSD.format(currentAlert.target)})`);
      renderAlertUI();
    }
  }

  // Canvas helper
  function roundRectPath(ctx, x, y, w, h, r) {
    ctx.beginPath();
    if (typeof ctx.roundRect === "function") ctx.roundRect(x, y, w, h, r);
    else {
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r);
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
    }
    ctx.closePath();
  }

  function renderMainChart() {
    const canvas = $("gold-chart-canvas");
    const empty = $("chart-empty");
    const frame = $("chart-frame");
    const rsiCanvas = $("rsi-chart-canvas");
    const rsiWait = $("rsi-wait");
    const rsiReadout = $("rsi-readout");
    if (!canvas || !empty || !frame) return;

    const tf = settings.timeframe;
    const arr = candlesByTf[tf] || [];
    const total = arr.length;
    const ind = getTfIndicators(tf);

    $("chart-count-badge").textContent = total < MIN_CHART_CANDLES ? `${total} / ${MIN_CHART_CANDLES} (${tf})` : `${total} (${tf})`;
    $("legend-trade").hidden = !openTrade;

    if (total < MIN_CHART_CANDLES) {
      empty.hidden = false;
      canvas.hidden = true;
      $("chart-empty-count").textContent = `${total} / ${MIN_CHART_CANDLES} (${tf})`;
      if (rsiCanvas && rsiWait) {
        rsiCanvas.hidden = true;
        rsiWait.hidden = false;
        rsiReadout.textContent = ind.rsi14 !== null ? ind.rsi14.toFixed(1) : `(${total}/15)`;
      }
      return;
    }

    empty.hidden = true;
    canvas.hidden = false;

    const cssW = Math.max(240, Math.floor(frame.clientWidth || 340));
    const cssH = 228;
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    if (canvas.width !== Math.floor(cssW * dpr) || canvas.height !== Math.floor(cssH * dpr)) {
      canvas.width = Math.floor(cssW * dpr);
      canvas.height = Math.floor(cssH * dpr);
    }

    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);

    ctx.fillStyle = "#101217";
    ctx.fillRect(0, 0, cssW, cssH);

    const pad = { top: 14, right: 68, bottom: 24, left: 6 };
    const plotW = Math.max(100, cssW - pad.left - pad.right);
    const plotH = Math.max(90, cssH - pad.top - pad.bottom);

    const startIdx = Math.max(0, total - MAX_VISIBLE_CANDLES);
    const visible = arr.slice(startIdx);
    const visEma9 = ind.ema9Series.slice(startIdx);
    const visEma21 = ind.ema21Series.slice(startIdx);

    let minP = Infinity;
    let maxP = -Infinity;
    for (let i = 0; i < visible.length; i += 1) {
      if (visible[i].l < minP) minP = visible[i].l;
      if (visible[i].h > maxP) maxP = visible[i].h;
      if (visEma9[i] !== null) {
        if (visEma9[i] < minP) minP = visEma9[i];
        if (visEma9[i] > maxP) maxP = visEma9[i];
      }
      if (visEma21[i] !== null) {
        if (visEma21[i] < minP) minP = visEma21[i];
        if (visEma21[i] > maxP) maxP = visEma21[i];
      }
    }
    if (openTrade) {
      minP = Math.min(minP, openTrade.entry, openTrade.sl, openTrade.tp1);
      maxP = Math.max(maxP, openTrade.entry, openTrade.sl, openTrade.tp1);
    }
    if (!Number.isFinite(minP) || !Number.isFinite(maxP)) return;

    let span = maxP - minP;
    if (span < 0.02) {
      minP -= 1;
      maxP += 1;
      span = maxP - minP;
    } else {
      const m = span * 0.12;
      minP -= m;
      maxP += m;
      span = maxP - minP;
    }

    const toY = (p) => pad.top + ((maxP - p) / span) * plotH;
    const n = visible.length;
    const slotW = plotW / n;
    const bodyW = Math.max(4, Math.min(16, slotW * 0.64));
    const toX = (i) => pad.left + slotW * i + slotW * 0.5;

    // Grid
    ctx.font = '500 9.5px "IBM Plex Mono", monospace';
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    for (let g = 0; g <= 4; g += 1) {
      const val = maxP - (span * g) / 4;
      const y = toY(val);
      ctx.strokeStyle = "#1f2430";
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(pad.left, y);
      ctx.lineTo(pad.left + plotW, y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = "#727786";
      ctx.fillText(formatPriceNum(val), pad.left + plotW + 5, y);
    }

    // Trade lines
    if (openTrade) {
      const drawLvl = (val, col, dash, tag) => {
        const y = toY(val);
        ctx.strokeStyle = col;
        ctx.lineWidth = 1.2;
        ctx.setLineDash(dash);
        ctx.beginPath();
        ctx.moveTo(pad.left, y);
        ctx.lineTo(pad.left + plotW, y);
        ctx.stroke();
        ctx.setLineDash([]);
        const tw = 58;
        const th = 13;
        const tx = pad.left + plotW + 3;
        const ty = Math.max(2, Math.min(cssH - pad.bottom - th, y - th / 2));
        ctx.fillStyle = col;
        roundRectPath(ctx, tx, ty, tw, th, 3);
        ctx.fill();
        ctx.fillStyle = "#0b0c0f";
        ctx.font = '700 8.5px "IBM Plex Mono", monospace';
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(`${tag} ${val.toFixed(0)}`, tx + tw / 2, ty + th / 2 + 0.5);
      };
      drawLvl(openTrade.tp1, "#22c55e", [5, 3], "TP1");
      drawLvl(openTrade.sl, "#ef4444", [5, 3], "SL");
      drawLvl(openTrade.entry, "#d4af37", [2, 3], "ENT");
    }

    // Candlesticks
    for (let i = 0; i < n; i += 1) {
      const c = visible[i];
      const x = toX(i);
      const isUp = c.c >= c.o;
      const col = isUp ? "#22c55e" : "#ef4444";
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x, toY(c.h));
      ctx.lineTo(x, toY(c.l));
      ctx.stroke();
      const top = Math.min(toY(c.o), toY(c.c));
      const h = Math.max(2, Math.abs(toY(c.c) - toY(c.o)));
      ctx.fillStyle = col;
      roundRectPath(ctx, x - bodyW / 2, top, bodyW, h, 1.5);
      ctx.fill();
    }

    // EMAs
    const drawLine = (series, col) => {
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.8;
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      ctx.beginPath();
      let started = false;
      for (let i = 0; i < series.length; i += 1) {
        if (series[i] === null) continue;
        const x = toX(i);
        const y = toY(series[i]);
        if (!started) { ctx.moveTo(x, y); started = true; }
        else ctx.lineTo(x, y);
      }
      if (started) ctx.stroke();
    };
    drawLine(visEma9, "#3b82f6");
    drawLine(visEma21, "#f97316");

    // Open trade BUY/SELL marker
    if (openTrade) {
      const dur = TIMEFRAMES[tf];
      const bucket = Math.floor(Date.parse(openTrade.openedAt || "") / dur) * dur;
      let eIdx = visible.findIndex((c) => c.t === bucket);
      if (eIdx === -1 && Number.isFinite(bucket) && bucket >= visible[0].t) eIdx = n - 1;
      if (eIdx >= 0) {
        const c = visible[eIdx];
        const mx = toX(eIdx);
        const isBuy = openTrade.side === "BUY";
        const mCol = isBuy ? "#22c55e" : "#ef4444";
        ctx.fillStyle = mCol;
        ctx.beginPath();
        if (isBuy) {
          const by = Math.min(pad.top + plotH - 6, toY(c.l) + 5);
          ctx.moveTo(mx, by);
          ctx.lineTo(mx - 5, by + 7);
          ctx.lineTo(mx + 5, by + 7);
        } else {
          const by = Math.max(pad.top + 6, toY(c.h) - 5);
          ctx.moveTo(mx, by);
          ctx.lineTo(mx - 5, by - 7);
          ctx.lineTo(mx + 5, by - 7);
        }
        ctx.closePath();
        ctx.fill();
      }
    }

    // Last price pill
    const lastC = visible[n - 1];
    const lastY = toY(lastC.c);
    const lCol = lastC.c >= lastC.o ? "#22c55e" : "#ef4444";
    ctx.strokeStyle = lCol;
    ctx.lineWidth = 1;
    ctx.setLineDash([2, 2]);
    ctx.beginPath();
    ctx.moveTo(pad.left, lastY);
    ctx.lineTo(pad.left + plotW, lastY);
    ctx.stroke();
    ctx.setLineDash([]);

    const pw = 62;
    const ph = 18;
    const px = pad.left + plotW + 2;
    const py = Math.max(2, Math.min(cssH - pad.bottom - ph, lastY - ph / 2));
    ctx.fillStyle = lCol;
    roundRectPath(ctx, px, py, pw, ph, 4);
    ctx.fill();
    ctx.fillStyle = "#0b0c0f";
    ctx.font = '700 9.5px "IBM Plex Mono", monospace';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(formatPriceNum(lastC.c), px + pw / 2, py + ph / 2 + 0.5);

    // Time labels
    ctx.fillStyle = "#727786";
    ctx.font = '500 9px "IBM Plex Mono", monospace';
    ctx.textBaseline = "top";
    const maxLabels = Math.min(n, Math.max(2, Math.floor(plotW / 66)));
    for (let i = 0; i < maxLabels; i += 1) {
      const idx = maxLabels === 1 ? 0 : Math.round((i * (n - 1)) / (maxLabels - 1));
      const lbl = formatDubaiTime(new Date(visible[idx].t), false);
      ctx.textAlign = i === 0 ? "left" : i === maxLabels - 1 ? "right" : "center";
      const dx = i === 0 ? pad.left : i === maxLabels - 1 ? pad.left + plotW : toX(idx);
      ctx.fillText(lbl, dx, pad.top + plotH + 7);
    }

    // RSI 14 Panel below chart
    if (rsiCanvas && rsiWait) {
      const visRsi = ind.rsiSeries.slice(startIdx);
      if (ind.rsi14 === null) {
        rsiCanvas.hidden = true;
        rsiWait.hidden = false;
        rsiReadout.textContent = `(${total}/15)`;
      } else {
        rsiCanvas.hidden = false;
        rsiWait.hidden = true;
        rsiReadout.textContent = ind.rsi14.toFixed(1);

        const rW = Math.max(220, Math.floor(rsiCanvas.parentElement?.clientWidth - 16 || cssW));
        const rH = 76;
        if (rsiCanvas.width !== Math.floor(rW * dpr) || rsiCanvas.height !== Math.floor(rH * dpr)) {
          rsiCanvas.width = Math.floor(rW * dpr);
          rsiCanvas.height = Math.floor(rH * dpr);
        }
        const rc = rsiCanvas.getContext("2d");
        if (rc) {
          rc.setTransform(dpr, 0, 0, dpr, 0, 0);
          rc.clearRect(0, 0, rW, rH);
          const rp = { top: 6, right: 32, bottom: 6, left: 4 };
          const rwPlot = rW - rp.left - rp.right;
          const rhPlot = rH - rp.top - rp.bottom;
          const ry = (v) => rp.top + ((100 - v) / 100) * rhPlot;

          for (const lvl of [70, 50, 30]) {
            rc.strokeStyle = lvl === 50 ? "#2e3442" : "#252a35";
            rc.lineWidth = 1;
            rc.setLineDash([3, 3]);
            rc.beginPath();
            rc.moveTo(rp.left, ry(lvl));
            rc.lineTo(rp.left + rwPlot, ry(lvl));
            rc.stroke();
            rc.setLineDash([]);
            rc.fillStyle = "#727786";
            rc.font = '500 8.5px "IBM Plex Mono", monospace';
            rc.textAlign = "left";
            rc.textBaseline = "middle";
            rc.fillText(String(lvl), rp.left + rwPlot + 4, ry(lvl));
          }

          rc.strokeStyle = "#d4af37";
          rc.lineWidth = 1.6;
          rc.beginPath();
          let st = false;
          for (let i = 0; i < visRsi.length; i += 1) {
            if (visRsi[i] === null) continue;
            const x = rp.left + (rwPlot / n) * i + rwPlot / n / 2;
            const y = ry(visRsi[i]);
            if (!st) { rc.moveTo(x, y); st = true; }
            else rc.lineTo(x, y);
          }
          if (st) rc.stroke();
        }
      }
    }
  }

  function renderBalanceCurve(canvasId, curve) {
    const canvas = $(canvasId);
    if (!canvas) return;
    const parent = canvas.parentElement;
    if (!parent || parent.offsetParent === null) return;
    const w = Math.max(200, Math.floor(parent.clientWidth - 16 || 280));
    const h = 112;
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const pts = curve.length >= 2 ? curve : [PAPER_INITIAL_BALANCE, paperBalance];
    let minV = Math.min(...pts);
    let maxV = Math.max(...pts);
    if (maxV - minV < 1) { minV -= 5; maxV += 5; }
    else { const pad = (maxV - minV) * 0.16; minV -= pad; maxV += pad; }

    const p = { top: 10, right: 48, bottom: 14, left: 6 };
    const pw = w - p.left - p.right;
    const ph = h - p.top - p.bottom;
    const toX = (i) => p.left + (pw * i) / (pts.length - 1);
    const toY = (v) => p.top + ((maxV - v) / (maxV - minV)) * ph;

    // Baseline $360
    const baseY = toY(PAPER_INITIAL_BALANCE);
    ctx.strokeStyle = "#2b303c";
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(p.left, baseY);
    ctx.lineTo(p.left + pw, baseY);
    ctx.stroke();
    ctx.setLineDash([]);

    // Area + line
    const up = pts[pts.length - 1] >= PAPER_INITIAL_BALANCE;
    const col = up ? "#22c55e" : "#ef4444";
    const grad = ctx.createLinearGradient(0, p.top, 0, p.top + ph);
    grad.addColorStop(0, up ? "rgba(34,197,94,0.22)" : "rgba(239,68,68,0.22)");
    grad.addColorStop(1, "rgba(0,0,0,0)");
    ctx.beginPath();
    pts.forEach((v, i) => (i === 0 ? ctx.moveTo(toX(i), toY(v)) : ctx.lineTo(toX(i), toY(v))));
    ctx.lineTo(toX(pts.length - 1), p.top + ph);
    ctx.lineTo(toX(0), p.top + ph);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.strokeStyle = col;
    ctx.lineWidth = 2;
    ctx.beginPath();
    pts.forEach((v, i) => (i === 0 ? ctx.moveTo(toX(i), toY(v)) : ctx.lineTo(toX(i), toY(v))));
    ctx.stroke();

    ctx.fillStyle = "#8d92a0";
    ctx.font = '600 9px "IBM Plex Mono", monospace';
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(`$${maxV.toFixed(0)}`, p.left + pw + 4, p.top + 4);
    ctx.fillText(`$${minV.toFixed(0)}`, p.left + pw + 4, p.top + ph - 4);
  }

  // UI Renderers
  function renderMarketHeader() {
    const hPill = $("header-market-pill");
    const hText = $("header-market-text");
    const badge = $("market-badge");
    hPill.classList.remove("open", "closed", "checking");
    badge.classList.remove("open", "closed", "checking");

    if (marketStatus === "open") {
      hPill.classList.add("open");
      hText.textContent = "OPEN";
      badge.classList.add("open");
      badge.textContent = "بازار باز / Open";
    } else if (marketStatus === "closed") {
      hPill.classList.add("closed");
      hText.textContent = "CLOSED";
      badge.classList.add("closed");
      badge.textContent = "بازار بسته / Closed";
    } else {
      hPill.classList.add("checking");
      hText.textContent = `${unchangedFetchCount}/${MARKET_CLOSED_UNCHANGED_FETCHES}`;
      badge.classList.add("checking");
      badge.textContent = `بررسی · Checking (${unchangedFetchCount}/${MARKET_CLOSED_UNCHANGED_FETCHES})`;
    }
  }

  function renderSignalTab(sig) {
    $("signal-cond-pill").textContent = `${sig.conditionsMet} / 3`;
    const card = $("signal-main-card");
    card.className = `signal-banner ${sig.action.toLowerCase()}`;
    $("signal-action-label").textContent =
      sig.action === "BUY" ? "خرید / BUY" : sig.action === "SELL" ? "فروش / SELL" : "صبر کن / WAIT";
    $("signal-reason-fa").textContent = sig.reasonFa;

    const setCond = (id, stateId, ok, text) => {
      const el = $(id);
      el.classList.remove("met", "miss");
      el.classList.add(ok ? "met" : "miss");
      $(stateId).textContent = text;
    };
    setCond("cond-market", "cond-market-state", sig.marketOpen, sig.marketOpen ? "OK" : marketStatus === "closed" ? "CLOSED" : "WAIT");
    setCond("cond-trend", "cond-trend-state", sig.trend15 === "up" || sig.trend15 === "down", sig.trend15 === "up" ? "UP" : sig.trend15 === "down" ? "DOWN" : "NONE");
    setCond("cond-entry", "cond-entry-state", sig.action !== "WAIT", sig.action !== "WAIT" ? sig.action : "WAIT");

    $("sig-entry").textContent = sig.entry !== null ? fmtUSD.format(sig.entry) : "--";
    $("sig-sl").textContent = sig.sl !== null ? fmtUSD.format(sig.sl) : "--";
    $("sig-tp1").textContent = sig.tp1 !== null ? fmtUSD.format(sig.tp1) : "--";
    $("sig-tp2").textContent = sig.tp2 !== null ? fmtUSD.format(sig.tp2) : "--";
    $("sig-rr").textContent = sig.rr;

    $("ind-15m-ema9").textContent = sig.ind15.ema9 !== null ? formatPriceNum(sig.ind15.ema9) : `${sig.ind15.count}/9`;
    $("ind-15m-ema21").textContent = sig.ind15.ema21 !== null ? formatPriceNum(sig.ind15.ema21) : `${sig.ind15.count}/21`;
    $("ind-tf-ema-lbl").textContent = `${settings.timeframe} Trend`;
    $("ind-tf-trend").textContent = sig.indTf.trend === "up" ? "UP" : sig.indTf.trend === "down" ? "DOWN" : "NONE";
    $("ind-tf-rsi").textContent = sig.indTf.rsi14 !== null ? sig.indTf.rsi14.toFixed(1) : `${sig.indTf.count}/15`;

    // Real signal history + Win rate
    const closedSigs = signalHistory.filter((s) => s.result === "win" || s.result === "loss");
    const winSigs = closedSigs.filter((s) => s.result === "win").length;
    $("signal-winrate-pill").textContent =
      closedSigs.length > 0 ? `Win Rate: ${((winSigs / closedSigs.length) * 100).toFixed(0)}% (${winSigs}/${closedSigs.length})` : "Win Rate: --";

    const list = $("signal-history-list");
    const empty = $("signal-history-empty");
    if (signalHistory.length === 0) {
      empty.hidden = false;
      list.hidden = true;
      list.textContent = "";
    } else {
      empty.hidden = true;
      list.hidden = false;
      list.textContent = "";
      for (const s of signalHistory) {
        const li = document.createElement("li");
        li.className = "list-card";
        const top = document.createElement("div");
        top.className = "list-top";
        const side = document.createElement("span");
        side.className = `list-side ${s.side === "BUY" ? "green" : "red"}`;
        side.textContent = `${s.side} · ${s.timeframe}`;
        const st = document.createElement("span");
        st.className = `list-pnl ${s.result === "win" ? "green" : s.result === "loss" ? "red" : "gold"}`;
        st.textContent = s.status;
        top.append(side, st);
        const mid = document.createElement("div");
        mid.className = "list-mid mono-xs muted";
        mid.setAttribute("dir", "ltr");
        mid.textContent = `E:${formatPriceNum(s.entry)} SL:${formatPriceNum(s.sl)} TP1:${formatPriceNum(s.tp1)}`;
        const reason = document.createElement("p");
        reason.className = "list-reason";
        reason.textContent = `${s.reasonFa} (${formatDubaiTime(new Date(s.at))})`;
        li.append(top, mid, reason);
        list.appendChild(li);
      }
    }
  }

  function renderAutopilotAndStats() {
    const stats = computeStats();
    const dailyLimitDollars = Math.round(paperBalance * (settings.maxDailyLossPct / 100) * 100) / 100;

    $("autopilot-toggle").setAttribute("aria-checked", String(autopilotEnabled));
    $("autopilot-toggle-label").textContent = autopilotEnabled ? "ON" : "OFF";
    $("ap-risk-readout").textContent = `${settings.riskPct}%`;
    $("ap-daily-limit-readout").textContent = `-${fmtUSD.format(dailyLimitDollars)}`;
    const tpnlEl = $("ap-today-pnl");
    tpnlEl.textContent = formatSignedUSD(stats.todayPnl);
    tpnlEl.className = stats.todayPnl > 0 ? "green" : stats.todayPnl < 0 ? "red" : "";

    const box = $("ap-signal-box");
    const main = $("ap-signal-main");
    const sub = $("ap-signal-sub");
    const todayKey = fmtIsoDay.format(new Date());

    if (emergencyStopped) {
      box.className = "ap-status-box stopped";
      main.textContent = "توقف فوری فعال شد / Emergency Stop";
      sub.textContent = "اتوپایلوت خاموش و معامله باز بسته شد.";
    } else if (dailyLossHaltedDay === todayKey || stats.todayPnl <= -dailyLimitDollars) {
      box.className = "ap-status-box stopped";
      main.textContent = "سقف ضرر روزانه پر شد / Daily Loss Limit Reached";
      sub.textContent = "اتوپایلوت برای محافظت از حساب متوقف شد.";
    } else if (marketStatus === "closed") {
      box.className = "ap-status-box closed";
      main.textContent = "بازار بسته، معامله نمی‌کنم / Market closed, no trading";
      sub.textContent = "قیمت ثابت است — هیچ معامله‌ای باز نمی‌شود.";
    } else if (!autopilotEnabled) {
      box.className = "ap-status-box wait";
      main.textContent = "اتوپایلوت خاموش است / Autopilot Off";
      sub.textContent = "برای پایش استراتژی مجازی روشن کنید.";
    } else if (openTrade) {
      box.className = `ap-status-box ${openTrade.side.toLowerCase()}`;
      main.textContent = `معامله ${openTrade.side} باز / Open ${openTrade.side}`;
      sub.textContent = "پایش خودکار حد سود و حد ضرر فعال است.";
    } else {
      box.className = "ap-status-box wait";
      main.textContent = "صبر کن / Wait";
      sub.textContent = "در انتظار سیگنال ۳/۳ روی بازار باز.";
    }

    // Open trade box
    if (openTrade) {
      $("ap-open-trade").hidden = false;
      const sideBadge = $("open-trade-side");
      sideBadge.className = `side-badge ${openTrade.side.toLowerCase()}`;
      sideBadge.textContent = openTrade.side;
      $("open-trade-entry").textContent = formatPriceNum(openTrade.entry);
      $("open-trade-sl").textContent = formatPriceNum(openTrade.sl);
      $("open-trade-tp1").textContent = formatPriceNum(openTrade.tp1);
      $("open-trade-tp2").textContent = formatPriceNum(openTrade.tp2);
      $("open-trade-meta").textContent = `Risk ${fmtUSD.format(openTrade.riskAmount)} (${settings.riskPct}%) · ${openTrade.units.toFixed(3)} oz`;
      const pnlEl = $("open-trade-pnl");
      if (Number.isFinite(lastGoldPrice)) {
        const pnl = openTrade.side === "BUY" ? (lastGoldPrice - openTrade.entry) * openTrade.units : (openTrade.entry - lastGoldPrice) * openTrade.units;
        pnlEl.className = `live-pnl ${pnl >= 0 ? "green" : "red"}`;
        pnlEl.textContent = formatSignedUSD(pnl);
      } else {
        pnlEl.className = "live-pnl";
        pnlEl.textContent = "--";
      }
    } else {
      $("ap-open-trade").hidden = true;
    }

    // Balance & Stats (Paper + Journal tabs)
    const wrStr = stats.winRate !== null ? `${stats.winRate.toFixed(1)}%` : "--";
    const pfStr = stats.profitFactor === null ? "--" : !Number.isFinite(stats.profitFactor) ? "∞" : stats.profitFactor.toFixed(2);
    const ddStr = `${stats.maxDDPct.toFixed(2)}%`;

    $("paper-balance").textContent = fmtUSD.format(paperBalance);
    $("stat-total-trades").textContent = String(stats.total);
    $("stat-win-rate").textContent = wrStr;
    $("stat-pf").textContent = pfStr;
    $("stat-max-dd").textContent = ddStr;

    $("j-balance-readout").textContent = fmtUSD.format(paperBalance);
    $("j-weekly-trades").textContent = String(stats.weeklyTrades);
    const wpnl = $("j-weekly-pnl");
    wpnl.textContent = formatSignedUSD(stats.weeklyPnl);
    wpnl.className = stats.weeklyPnl > 0 ? "green" : stats.weeklyPnl < 0 ? "red" : "";
    $("j-stat-pf").textContent = pfStr;
    $("j-stat-dd").textContent = ddStr;

    // Real mode lock (strictly >= 30 closed real paper trades!)
    const pct = Math.min(100, (stats.total / REAL_MODE_REQUIRED_TRADES) * 100);
    $("real-progress-text").textContent = `${stats.total} / ${REAL_MODE_REQUIRED_TRADES}`;
    $("real-progress-fill").style.width = `${pct}%`;
    const lockCard = $("real-mode-card");
    if (stats.total >= REAL_MODE_REQUIRED_TRADES) {
      lockCard.classList.add("unlocked");
      $("real-mode-title").textContent = "شرط ۳۰ معامله تکمیل شد — نیازمند سرور امن";
      $("real-mode-reason").textContent = "شما حداقل ۳۰ معامله بسته شده در حساب مجازی ثبت کرده‌اید. برای شروع معاملات واقعی، اتصال به سرور امن مستقل الزامی است.";
    } else {
      lockCard.classList.remove("unlocked");
      $("real-mode-title").textContent = "حالت واقعی قفل است / Real Mode Locked";
      $("real-mode-reason").textContent = `برای محافظت از سرمایه شما، حالت واقعی تا ثبت حداقل ۳۰ معامله بسته‌شده واقعی در حساب مجازی قفل می‌ماند (${stats.total}/30). باز شدن با داده جعلی ممکن نیست.`;
    }

    // Trade Journal list
    $("journal-count").textContent = `(${journal.length})`;
    const jList = $("journal-list");
    const jEmpty = $("journal-empty");
    if (journal.length === 0) {
      jEmpty.hidden = false;
      jList.hidden = true;
      jList.textContent = "";
    } else {
      jEmpty.hidden = true;
      jList.hidden = false;
      jList.textContent = "";
      for (const t of journal) {
        const li = document.createElement("li");
        li.className = "list-card";
        const top = document.createElement("div");
        top.className = "list-top";
        const side = document.createElement("span");
        side.className = `list-side ${t.side === "BUY" ? "green" : "red"}`;
        side.textContent = `${t.side} · ${t.reason}`;
        const pnl = document.createElement("span");
        pnl.className = `list-pnl ${t.pnl >= 0 ? "green" : "red"}`;
        pnl.textContent = formatSignedUSD(t.pnl);
        top.append(side, pnl);
        const mid = document.createElement("div");
        mid.className = "list-mid mono-xs muted";
        mid.setAttribute("dir", "ltr");
        mid.textContent = `${formatPriceNum(t.entry)} → ${formatPriceNum(t.exit)} | SL:${formatPriceNum(t.sl)} TP1:${formatPriceNum(t.tp1)}`;
        const reason = document.createElement("p");
        reason.className = "list-reason";
        reason.textContent = `${t.entryReason || ""} · ${formatDubaiTime(new Date(t.closedAt))}`;
        li.append(top, mid, reason);
        jList.appendChild(li);
      }
    }

    renderBalanceCurve("ap-balance-canvas", stats.curve);
    renderBalanceCurve("journal-balance-canvas", stats.curve);
  }

  function renderAlertUI() {
    const pill = $("alert-status-pill");
    const form = $("alert-form");
    const panel = $("active-alert-panel");
    pill.className = "alert-status-pill";
    if (!currentAlert) {
      pill.classList.add("off");
      pill.textContent = "Off";
      form.hidden = false;
      panel.hidden = true;
      return;
    }
    form.hidden = true;
    panel.hidden = false;
    const dirLabel = currentAlert.direction === "above" ? "بالاتر از / Above" : "پایین‌تر از / Below";
    $("active-alert-condition").textContent = `${dirLabel} ${fmtUSD.format(currentAlert.target)}`;
    if (currentAlert.triggered) {
      pill.classList.add(currentAlert.direction === "above" ? "triggered-above" : "triggered-below");
      pill.textContent = "Triggered";
      $("active-alert-sub").textContent = `فعال شد در ${fmtUSD.format(currentAlert.triggeredPrice || 0)} · ${formatDubaiTime(new Date(currentAlert.triggeredAt || Date.now()))}`;
    } else {
      pill.classList.add("active");
      pill.textContent = "Active";
      $("active-alert-sub").textContent = "در حال پایش هر ۵ ثانیه · Checking every 5s";
    }
  }

  function renderAlertHistory() {
    const list = $("alert-history-list");
    const empty = $("alert-history-empty");
    if (alertHistory.length === 0) {
      empty.hidden = false;
      list.hidden = true;
      list.textContent = "";
      return;
    }
    empty.hidden = true;
    list.hidden = false;
    list.textContent = "";
    for (const a of alertHistory) {
      const li = document.createElement("li");
      li.className = "list-card";
      const top = document.createElement("div");
      top.className = "list-top";
      const t = document.createElement("span");
      t.className = "list-side gold";
      t.textContent = a.title;
      const tm = document.createElement("span");
      tm.className = "mono-xs muted";
      tm.setAttribute("dir", "ltr");
      tm.textContent = formatDubaiTime(new Date(a.at));
      top.append(t, tm);
      if (a.detail) {
        const d = document.createElement("p");
        d.className = "list-reason mono-xs";
        d.setAttribute("dir", "ltr");
        d.textContent = a.detail;
        li.append(top, d);
      } else {
        li.appendChild(top);
      }
      list.appendChild(li);
    }
  }

  function updateRiskCalcUI() {
    const bal = parseFloat($("calc-balance").value);
    const risk = parseFloat($("calc-risk").value);
    const entry = parseFloat($("calc-entry").value);
    const sl = parseFloat($("calc-sl").value);
    const errEl = $("calc-error");

    if (!$("calc-entry").value.trim() || !$("calc-sl").value.trim()) {
      errEl.hidden = true;
      $("calc-lot").textContent = "--";
      $("calc-oz").textContent = "--";
      $("calc-max-loss").textContent = "--";
      $("calc-tps").textContent = "--";
      return;
    }

    const res = calculatePositionSize(bal, risk, entry, sl);
    if (res.error) {
      errEl.textContent = res.error;
      errEl.hidden = false;
      $("calc-lot").textContent = "--";
      $("calc-oz").textContent = "--";
      $("calc-max-loss").textContent = "--";
      $("calc-tps").textContent = "--";
      return;
    }
    errEl.hidden = true;
    $("calc-lot").textContent = `${res.lots.toFixed(4)} lot`;
    $("calc-oz").textContent = `${res.ounces.toFixed(3)} oz`;
    $("calc-max-loss").textContent = `-${fmtUSD.format(res.maxLoss)}`;
    $("calc-tps").textContent = `${formatPriceNum(res.tp1)} / ${formatPriceNum(res.tp2)}`;
  }

  function applyLanguage() {
    document.documentElement.setAttribute("data-lang", settings.lang);
    document.documentElement.setAttribute("lang", settings.lang === "en" ? "en" : "fa");
    document.documentElement.setAttribute("dir", settings.lang === "en" ? "ltr" : "rtl");
  }

  function syncSettingsUI() {
    $("setting-risk").value = String(settings.riskPct);
    $("setting-daily-loss").value = String(settings.maxDailyLossPct);
    $("setting-timeframe").value = settings.timeframe;
    $("setting-lang").value = settings.lang;
    $("setting-clock").value = settings.clock24 ? "24" : "12";
    $("setting-sound").checked = settings.soundEnabled;
    $("toggle-signal-alert").checked = settings.signalAlerts;
    $("toggle-trade-alert").checked = settings.tradeAlerts;
    document.querySelectorAll(".tf-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.tf === settings.timeframe);
    });
    applyLanguage();
  }

  // Export journal CSV
  function exportJournalCSV() {
    const header = ["time_utc", "side", "entry", "exit", "sl", "tp1", "tp2", "pnl_usd", "reason", "balance_after", "entry_reason"];
    const rows = [header.join(",")];
    for (const t of journal) {
      const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
      rows.push([
        esc(t.closedAt), esc(t.side), t.entry, t.exit, t.sl, t.tp1, t.tp2,
        t.pnl, esc(t.reason), t.balanceAfter, esc(t.entryReason),
      ].join(","));
    }
    const csv = "\uFEFF" + rows.join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `herang-journal-${fmtIsoDay.format(new Date())}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  // Gold Price Polling (every 5 seconds)
  function flashPrice(dir) {
    const el = $("gold-price");
    el.classList.remove("flash-up", "flash-down");
    if (goldFlashTimer) clearTimeout(goldFlashTimer);
    if (dir === "up" || dir === "down") {
      el.classList.add(dir === "up" ? "flash-up" : "flash-down");
      goldFlashTimer = setTimeout(() => el.classList.remove("flash-up", "flash-down"), 800);
    }
  }

  function handleGoldSuccess(price, fetchedAt) {
    $("gold-loading").hidden = true;
    $("gold-error-wrap").hidden = true;
    $("gold-price-wrap").hidden = false;
    $("gold-meta").hidden = false;
    $("gold-price").textContent = fmtUSD.format(price);
    $("gold-updated-time").textContent = formatDubaiTime(fetchedAt);

    const deltaEl = $("gold-change");
    deltaEl.className = "price-delta";
    if (previousGoldPrice === null) {
      unchangedFetchCount = 1;
      marketStatus = "checking";
      deltaEl.classList.add("neutral");
      deltaEl.setAttribute("dir", "rtl");
      deltaEl.textContent = "اولین دریافت · Initial fetch";
    } else {
      const diff = price - previousGoldPrice;
      const pct = previousGoldPrice !== 0 ? (diff / previousGoldPrice) * 100 : 0;
      if (diff > 0) {
        unchangedFetchCount = 0;
        marketStatus = "open";
        deltaEl.classList.add("up");
        deltaEl.setAttribute("dir", "ltr");
        deltaEl.textContent = `▲ +$${Math.abs(diff).toFixed(Math.abs(diff) < 0.01 ? 4 : 2)} (+${Math.abs(pct).toFixed(2)}%)`;
        flashPrice("up");
      } else if (diff < 0) {
        unchangedFetchCount = 0;
        marketStatus = "open";
        deltaEl.classList.add("down");
        deltaEl.setAttribute("dir", "ltr");
        deltaEl.textContent = `▼ -$${Math.abs(diff).toFixed(Math.abs(diff) < 0.01 ? 4 : 2)} (-${Math.abs(pct).toFixed(2)}%)`;
        flashPrice("down");
      } else {
        unchangedFetchCount += 1;
        marketStatus = unchangedFetchCount >= MARKET_CLOSED_UNCHANGED_FETCHES ? "closed" : "checking";
        deltaEl.classList.add("neutral");
        deltaEl.setAttribute("dir", "rtl");
        deltaEl.textContent = "بدون تغییر · No change";
      }
    }

    previousGoldPrice = price;
    lastGoldPrice = price;
    lastGoldFetchedAt = fetchedAt;

    recordRealTick(price, fetchedAt);
    renderMarketHeader();
    checkPriceAlert(price, fetchedAt);

    // Auto-close open trade on TP1 / SL hit
    if (openTrade) {
      if (openTrade.side === "BUY") {
        if (price >= openTrade.tp1) closePaperTrade(price, "TP1", fetchedAt);
        else if (price <= openTrade.sl) closePaperTrade(price, "SL", fetchedAt);
      } else {
        if (price <= openTrade.tp1) closePaperTrade(price, "TP1", fetchedAt);
        else if (price >= openTrade.sl) closePaperTrade(price, "SL", fetchedAt);
      }
    }

    const sig = evaluateSignal(price);
    recordSignalAndUpdateOutcomes(sig, price, fetchedAt);

    if (
      autopilotEnabled &&
      !emergencyStopped &&
      !openTrade &&
      marketStatus === "open" &&
      sig.action !== "WAIT" &&
      sig.candleKey !== lastSignalKey
    ) {
      openPaperTradeFromSignal(sig, fetchedAt);
    }

    renderSignalTab(sig);
    renderMainChart();
    renderAutopilotAndStats();
  }

  function handleGoldError() {
    previousGoldPrice = null;
    lastGoldPrice = null;
    unchangedFetchCount = 0;
    marketStatus = "unknown";
    $("gold-price").textContent = "";
    $("gold-change").textContent = "";
    $("gold-loading").hidden = true;
    $("gold-price-wrap").hidden = true;
    $("gold-meta").hidden = true;
    $("gold-error-wrap").hidden = false;
    renderMarketHeader();
    renderSignalTab(evaluateSignal(NaN));
    renderAutopilotAndStats();
  }

  async function fetchGold() {
    if (isFetchingGold) return;
    isFetchingGold = true;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), GOLD_TIMEOUT_MS);
    try {
      const res = await fetch(GOLD_API_URL, { cache: "no-store", signal: ctrl.signal });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const price = typeof data?.price === "number" ? data.price : Number.NaN;
      if (!Number.isFinite(price) || price <= 0) throw new Error("Invalid price");
      handleGoldSuccess(price, new Date());
    } catch {
      handleGoldError();
    } finally {
      clearTimeout(timer);
      isFetchingGold = false;
    }
  }

  function startGoldPolling() {
    if (goldPollTimer) clearInterval(goldPollTimer);
    fetchGold();
    goldPollTimer = setInterval(fetchGold, GOLD_POLL_MS);
  }

  // Live Dubai Clock
  function renderClock() {
    const now = new Date();
    $("clock-time").textContent = formatDubaiTime(now, true);
    const dk = fmtIsoDay.format(now);
    if (dk !== lastDateKey) {
      lastDateKey = dk;
      $("date-en").textContent = fmtDateEn.format(now);
      $("date-fa").textContent = formatDubaiDateFa(now);
    }
  }

  function startClock() {
    if (tickTimer) clearTimeout(tickTimer);
    renderClock();
    tickTimer = setTimeout(startClock, 1000 - (Date.now() % 1000));
  }

  // Navigation
  function switchTab(tab) {
    activeTab = tab;
    document.querySelectorAll(".nav-btn").forEach((b) => {
      const active = b.dataset.tab === tab;
      b.classList.toggle("active", active);
      b.setAttribute("aria-selected", String(active));
    });
    document.querySelectorAll(".tab-panel").forEach((p) => {
      p.hidden = p.id !== `tab-${tab}`;
    });
    if (tab === "market") renderMainChart();
    if (tab === "autopilot" || tab === "journal") renderAutopilotAndStats();
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  function switchMode(mode) {
    activeMode = mode;
    document.querySelectorAll(".mode-tab").forEach((b) => {
      const active = b.dataset.mode === mode;
      b.classList.toggle("active", active);
      b.setAttribute("aria-selected", String(active));
    });
    document.querySelectorAll(".mode-panel").forEach((p) => {
      p.hidden = p.id !== `mode-${mode}`;
    });
    if (mode === "paper") renderAutopilotAndStats();
  }

  // Wire Event Listeners
  function bindEvents() {
    document.querySelectorAll(".nav-btn").forEach((btn) => {
      btn.addEventListener("click", () => switchTab(btn.dataset.tab));
    });

    document.querySelectorAll(".mode-tab").forEach((btn) => {
      btn.addEventListener("click", () => switchMode(btn.dataset.mode));
    });

    document.querySelectorAll(".tf-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        settings.timeframe = btn.dataset.tf;
        persistSettings();
        syncSettingsUI();
        renderMainChart();
        renderSignalTab(evaluateSignal(lastGoldPrice ?? NaN));
      });
    });

    $("global-banner-dismiss").addEventListener("click", () => {
      $("global-banner").hidden = true;
    });

    // Log & Copy Dubai timestamp
    $("capture-btn").addEventListener("click", async () => {
      const now = new Date();
      const str = `${fmtIsoDay.format(now)} ${formatDubaiTime(now, true)} (GST, UTC+4)`;
      const prev = loadJSON(KEYS.RECORD, null);
      const next = { count: prev && Number.isFinite(prev.count) ? prev.count + 1 : 1, value: str };
      saveJSON(KEYS.RECORD, next);
      $("record-count").textContent = String(next.count);
      $("record-value").textContent = next.value;
      $("last-record").hidden = false;

      let copied = false;
      if (navigator.clipboard && window.isSecureContext) {
        try { await navigator.clipboard.writeText(`هرنگ · ${str}`); copied = true; } catch {}
      }
      const fb = $("feedback-text");
      fb.textContent = copied ? "ثبت و کپی شد · Copied" : "ثبت شد · Recorded";
      fb.hidden = false;
      $("capture-btn").classList.add("confirmed");
      setTimeout(() => { fb.hidden = true; $("capture-btn").classList.remove("confirmed"); }, 2200);
    });

    // Autopilot toggle & Emergency Stop
    $("autopilot-toggle").addEventListener("click", () => {
      ensureAudio();
      autopilotEnabled = !autopilotEnabled;
      if (autopilotEnabled) {
        emergencyStopped = false;
        const todayKey = fmtIsoDay.format(new Date());
        if (dailyLossHaltedDay === todayKey) {
          autopilotEnabled = false;
          showGlobalBanner("red", "سقف ضرر روزانه فعال است / Daily Limit Active", "تا فردا یا ریست حساب مجازی امکان فعال‌سازی نیست.");
        }
      }
      try { localStorage.setItem(KEYS.AP_ENABLED, autopilotEnabled ? "1" : "0"); } catch {}
      renderAutopilotAndStats();
    });

    $("emergency-stop-btn").addEventListener("click", () => {
      autopilotEnabled = false;
      emergencyStopped = true;
      try { localStorage.setItem(KEYS.AP_ENABLED, "0"); } catch {}
      if (openTrade) {
        closePaperTrade(Number.isFinite(lastGoldPrice) ? lastGoldPrice : openTrade.entry, "Emergency Stop", new Date());
      }
      playBeeps(5);
      showGlobalBanner("red", "توقف فوری فعال شد / Emergency Stop", "اتوپایلوت خاموش و ایمن متوقف شد.");
      logAlertEvent("risk", "توقف فوری / Emergency Stop", "Autopilot disabled");
      renderAutopilotAndStats();
    });

    // Risk calculator
    ["calc-balance", "calc-risk", "calc-entry", "calc-sl"].forEach((id) => {
      $(id).addEventListener("input", updateRiskCalcUI);
      $(id).addEventListener("change", updateRiskCalcUI);
    });
    $("calc-fill-live-btn").addEventListener("click", () => {
      if (Number.isFinite(lastGoldPrice)) {
        $("calc-balance").value = paperBalance.toFixed(2);
        $("calc-risk").value = String(settings.riskPct);
        $("calc-entry").value = lastGoldPrice.toFixed(2);
        const dist = computeStopDistance(lastGoldPrice, settings.timeframe);
        $("calc-sl").value = (lastGoldPrice - dist).toFixed(2);
        updateRiskCalcUI();
      }
    });

    // Alerts
    const setDir = (d) => {
      alertDirection = d;
      $("dir-above-btn").classList.toggle("active", d === "above");
      $("dir-above-btn").setAttribute("aria-pressed", String(d === "above"));
      $("dir-below-btn").classList.toggle("active", d === "below");
      $("dir-below-btn").setAttribute("aria-pressed", String(d === "below"));
    };
    $("dir-above-btn").addEventListener("click", () => setDir("above"));
    $("dir-below-btn").addEventListener("click", () => setDir("below"));

    $("alert-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const val = parseFloat($("alert-target-input").value);
      const err = $("alert-validation");
      if (!Number.isFinite(val) || val <= 0) {
        err.textContent = "لطفاً قیمت معتبر وارد کنید · Enter a valid price";
        err.hidden = false;
        return;
      }
      ensureAudio();
      err.hidden = true;
      currentAlert = { target: Math.round(val * 100) / 100, direction: alertDirection, createdAt: new Date().toISOString(), triggered: false, triggeredAt: null, triggeredPrice: null };
      saveJSON(KEYS.ALERT, currentAlert);
      $("alert-target-input").value = "";
      renderAlertUI();
    });

    $("delete-alert-btn").addEventListener("click", () => {
      currentAlert = null;
      saveJSON(KEYS.ALERT, null);
      renderAlertUI();
    });

    $("test-sound-btn").addEventListener("click", () => {
      const ok = playBeeps(5, true);
      const fb = $("sound-feedback");
      fb.textContent = ok ? "پخش ۵ بوق تست و ویبره · Playing 5 beeps" : "تست ویبره ارسال شد · Vibration test sent";
      fb.hidden = false;
      setTimeout(() => { fb.hidden = true; }, 2600);
    });

    $("toggle-signal-alert").addEventListener("change", (e) => {
      settings.signalAlerts = e.target.checked;
      persistSettings();
    });
    $("toggle-trade-alert").addEventListener("change", (e) => {
      settings.tradeAlerts = e.target.checked;
      persistSettings();
    });
    $("clear-alert-history-btn").addEventListener("click", () => {
      alertHistory = [];
      saveJSON(KEYS.ALERT_HISTORY, []);
      renderAlertHistory();
    });

    // Journal Export
    $("export-journal-btn").addEventListener("click", exportJournalCSV);

    // Settings
    $("setting-risk").addEventListener("change", (e) => {
      settings.riskPct = parseFloat(e.target.value);
      persistSettings();
      renderAutopilotAndStats();
    });
    $("setting-daily-loss").addEventListener("change", (e) => {
      settings.maxDailyLossPct = parseFloat(e.target.value);
      persistSettings();
      renderAutopilotAndStats();
    });
    $("setting-timeframe").addEventListener("change", (e) => {
      settings.timeframe = e.target.value;
      persistSettings();
      syncSettingsUI();
      renderMainChart();
      renderSignalTab(evaluateSignal(lastGoldPrice ?? NaN));
    });
    $("setting-lang").addEventListener("change", (e) => {
      settings.lang = e.target.value;
      persistSettings();
      applyLanguage();
    });
    $("setting-clock").addEventListener("change", (e) => {
      settings.clock24 = e.target.value === "24";
      persistSettings();
      renderClock();
      if (lastGoldFetchedAt) $("gold-updated-time").textContent = formatDubaiTime(lastGoldFetchedAt);
      renderMainChart();
      renderAlertUI();
      renderAlertHistory();
      renderAutopilotAndStats();
    });
    $("setting-sound").addEventListener("change", (e) => {
      settings.soundEnabled = e.target.checked;
      persistSettings();
    });

    // Safe two-tap reset paper account
    $("reset-paper-btn").addEventListener("click", () => {
      const btn = $("reset-paper-btn");
      if (!resetArmed) {
        resetArmed = true;
        btn.textContent = "تأیید ریست؟ / Tap again to confirm";
        if (resetTimer) clearTimeout(resetTimer);
        resetTimer = setTimeout(() => {
          resetArmed = false;
          btn.textContent = "ریست حساب مجازی / Reset Paper Account";
        }, 4000);
        return;
      }
      if (resetTimer) clearTimeout(resetTimer);
      resetArmed = false;
      btn.textContent = "ریست حساب مجازی / Reset Paper Account";
      paperBalance = PAPER_INITIAL_BALANCE;
      openTrade = null;
      journal = [];
      signalHistory = [];
      lastSignalKey = null;
      emergencyStopped = false;
      dailyLossHaltedDay = null;
      autopilotEnabled = false;
      saveJSON(KEYS.BALANCE, paperBalance);
      saveJSON(KEYS.OPEN_TRADE, null);
      saveJSON(KEYS.JOURNAL, []);
      saveJSON(KEYS.SIGNALS, []);
      saveJSON(KEYS.LAST_SIG_CANDLE, null);
      try { localStorage.setItem(KEYS.AP_ENABLED, "0"); } catch {}
      renderSignalTab(evaluateSignal(lastGoldPrice ?? NaN));
      renderAutopilotAndStats();
      showGlobalBanner("gold", "حساب مجازی ریست شد / Paper Account Reset", "Balance reset to $360.00 · Real mode remains locked.");
    });

    window.addEventListener("resize", () => {
      if (activeTab === "market") renderMainChart();
      if (activeTab === "autopilot" || activeTab === "journal") renderAutopilotAndStats();
    });

    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) {
        startClock();
        startGoldPolling();
      }
    });
  }

  // Boot
  initState();
  syncSettingsUI();
  bindEvents();

  const savedRec = loadJSON(KEYS.RECORD, null);
  if (savedRec && Number.isFinite(savedRec.count) && typeof savedRec.value === "string") {
    $("record-count").textContent = String(savedRec.count);
    $("record-value").textContent = savedRec.value;
    $("last-record").hidden = false;
  }

  renderAlertUI();
  renderAlertHistory();
  renderMarketHeader();
  renderSignalTab(evaluateSignal(NaN));
  renderMainChart();
  renderAutopilotAndStats();
  startClock();
  startGoldPolling();
})();
