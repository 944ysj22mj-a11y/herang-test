(() => {
  "use strict";

  const TIME_ZONE = "Asia/Dubai";
  const GOLD_SYMBOL = "XAUUSD";
  const GOLD_API_URL = "https://api.gold-api.com/price/XAU";
  const BYBIT_BASE = "https://api.bybit.com";
  const BINANCE_VISION_BASE = "https://data-api.binance.vision";
  const REAL_BYBIT_BACKEND = "https://herangbackend.herang-store1970.workers.dev";
  const HERANG_TOKEN_KEY = "herang_token";
  const REAL_ACCOUNT_POLL_MS = 15000;

  const PRICE_POLL_MS = 5000;
  const FETCH_TIMEOUT_MS = 6500;
  const TOP50_REFRESH_MS = 60000;
  const TREND_CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes
  const MARKET_CLOSED_UNCHANGED_FETCHES = 3;

  const PAPER_INITIAL_BALANCE = 360;
  const REAL_MODE_REQUIRED_TRADES = 30;
  const XAU_LOT_OUNCES = 100;
  const TP1_R = 1.5;
  const TP2_R = 2.5;
  const MAX_CANDLES_PER_TF = 120;
  const MAX_VISIBLE_CANDLES = 40;
  const MIN_CHART_CANDLES = 5;
  const MAX_JOURNAL_PER_MKT = 150;
  const MAX_SIGNALS_PER_MKT = 80;
  const MAX_ALERT_HISTORY = 100;

  const TIMEFRAMES = {
    "1m": { ms: 60 * 1000, bybit: "1", binance: "1m" },
    "5m": { ms: 5 * 60 * 1000, bybit: "5", binance: "5m" },
    "15m": { ms: 15 * 60 * 1000, bybit: "15", binance: "15m" },
    "1h": { ms: 60 * 60 * 1000, bybit: "60", binance: "1h" },
  };

  const DEFAULT_MARKETS = [GOLD_SYMBOL, "BTCUSDT", "ETHUSDT", "SOLUSDT"];

  // Bilingual names for search (Persian & English)
  const COIN_NAMES = {
    XAU: { fa: "طلا", en: "Gold" },
    BTC: { fa: "بیت‌کوین", en: "Bitcoin" },
    ETH: { fa: "اتریوم", en: "Ethereum" },
    SOL: { fa: "سولانا", en: "Solana" },
    XRP: { fa: "ریپل", en: "Ripple" },
    BNB: { fa: "بایننس کوین", en: "BNB" },
    DOGE: { fa: "دوج‌کوین", en: "Dogecoin" },
    ADA: { fa: "کاردانو", en: "Cardano" },
    TRX: { fa: "ترون", en: "TRON" },
    AVAX: { fa: "آوالانچ", en: "Avalanche" },
    LINK: { fa: "چین‌لینک", en: "Chainlink" },
    DOT: { fa: "پولکادات", en: "Polkadot" },
    LTC: { fa: "لایت‌کوین", en: "Litecoin" },
    BCH: { fa: "بیت‌کوین کش", en: "Bitcoin Cash" },
    UNI: { fa: "یونی‌سواپ", en: "Uniswap" },
    SHIB: { fa: "شیبا", en: "Shiba Inu" },
    PEPE: { fa: "پپه", en: "Pepe" },
    SUI: { fa: "سویی", en: "Sui" },
    TON: { fa: "تون‌کوین", en: "Toncoin" },
    MATIC: { fa: "پالیگان", en: "Polygon" },
    POL: { fa: "پالیگان", en: "Polygon" },
    NEAR: { fa: "نیر", en: "Near" },
    APT: { fa: "آپتوس", en: "Aptos" },
    ARB: { fa: "آربیتروم", en: "Arbitrum" },
    OP: { fa: "آپتیمیزم", en: "Optimism" },
    ATOM: { fa: "کازماس", en: "Cosmos" },
    XLM: { fa: "استلار", en: "Stellar" },
    ETC: { fa: "اتریوم کلاسیک", en: "Ethereum Classic" },
    FIL: { fa: "فایل‌کوین", en: "Filecoin" },
    HBAR: { fa: "هدرا", en: "Hedera" },
    AAVE: { fa: "آوه", en: "Aave" },
    ICP: { fa: "اینترنت کامپیوتر", en: "Internet Computer" },
    INJ: { fa: "اینجکتیو", en: "Injective" },
    FTM: { fa: "فانتوم", en: "Fantom" },
    WIF: { fa: "داگ‌ویف‌هت", en: "dogwifhat" },
    BONK: { fa: "بانک", en: "Bonk" },
    FLOKI: { fa: "فلوکی", en: "Floki" },
    ZEC: { fa: "زی‌کش", en: "Zcash" },
    XMR: { fa: "مونرو", en: "Monero" },
    ALGO: { fa: "الگوراند", en: "Algorand" },
    VET: { fa: "ویچین", en: "VeChain" },
    USDC: { fa: "یواس‌دی کوین", en: "USD Coin" },
    FDUSD: { fa: "اف‌دی‌یواس‌دی", en: "First Digital USD" },
    ENA: { fa: "اتنا", en: "Ethena" },
    RENDER: { fa: "رندر", en: "Render" },
    FET: { fa: "فت", en: "Fetch.ai" },
    TAO: { fa: "بیت‌تنسور", en: "Bittensor" },
    SEI: { fa: "سی", en: "Sei" },
    RUNE: { fa: "تورچین", en: "THORChain" },
    MKR: { fa: "میکر", en: "Maker" },
  };

  const KEYS = {
    FORMAT: "herang_clock_format",
    RECORD: "herang_last_record",
    ALERT: "herang_price_alert",
    ALERT_HISTORY: "herang_alert_history",
    ACTIVE_MARKET: "herang_active_market_v1",
    CANDLES_GOLD: "herang_xaut_candles_v2",
    LEGACY_CANDLES: "herang_ap_candles",
    AP_ENABLED_MAP: "herang_ap_enabled_map_v1",
    LEGACY_AP_ENABLED: "herang_ap_enabled",
    BALANCE: "herang_ap_balance",
    OPEN_TRADES_MAP: "herang_open_trades_map_v1",
    LEGACY_OPEN_TRADE: "herang_ap_open_trade",
    JOURNALS_MAP: "herang_journals_map_v1",
    LEGACY_JOURNAL: "herang_ap_journal",
    SIGNALS_MAP: "herang_signals_map_v1",
    LEGACY_SIGNALS: "herang_signal_history_v1",
    LAST_SIG_MAP: "herang_last_sig_map_v1",
    SETTINGS: "herang_settings_v1",
    FAVS: "herang_fav_coins_v1",
    TREND_CACHE: "herang_top50_trend_cache_v3",
    BACKEND_URL: "herang_backend_url_v1",
  };

  const EXCLUDED_TOP50_BASES = new Set([
    "USDT", "USDC", "RLUSD", "USD1", "USDE", "DAI", "XAUT", "PAXG",
    "FDUSD", "TUSD", "BUSD", "USDP", "EUR", "AEUR", "U", "RWUSD", "PYUSD", "USDY",
    "EURI", "USDS", "BFUSD",
    // Wrapped / liquid-staked duplicate tokens
    "STETH", "WSTETH", "BBSOL", "WBTC", "CBETH", "WBETH", "MSOL", "JITOSOL", "BNSOL", "RETH", "WETH",
  ]);
  const MIN_SCAN_SCORE_BASE_USD = 1_000_000;
  const MIN_EMA_SPREAD_PCT = 0.15;
  const NEUTRAL_SPREAD_PCT = 0.1;
  const MAX_SCAN_SIGNALS = 5;

  function apiSymbolFor(market) {
    return market === GOLD_SYMBOL ? "XAUTUSDT" : market;
  }

  function isExcludedToken(symbol, price, changePct) {
    const base = baseOf(symbol);
    if (EXCLUDED_TOP50_BASES.has(base)) return true;
    if (Number.isFinite(changePct) && Number.isFinite(price)) {
      if (Math.abs(changePct) < 0.1 && price >= 0.95 && price <= 1.05) return true;
    }
    return false;
  }

  const $ = (id) => document.getElementById(id);

  // Formatters
  const fmtUSD2 = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  const fmtTime24 = new Intl.DateTimeFormat("en-GB", {
    timeZone: TIME_ZONE, hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
  });
  const fmtTime12 = new Intl.DateTimeFormat("en-US", {
    timeZone: TIME_ZONE, hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: true,
  });
  const fmtDateEn = new Intl.DateTimeFormat("en-GB", {
    timeZone: TIME_ZONE, weekday: "short", day: "numeric", month: "short", year: "numeric",
  });
  const fmtDateFa = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
    timeZone: TIME_ZONE, weekday: "long", day: "numeric", month: "long", year: "numeric",
  });
  const fmtIsoDay = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit",
  });

  function baseOf(symbol) {
    if (symbol === GOLD_SYMBOL) return "XAU";
    return symbol.endsWith("USDT") ? symbol.slice(0, -4) : symbol;
  }

  function coinNameInfo(symbol) {
    const base = baseOf(symbol);
    return COIN_NAMES[base] || { fa: base, en: base };
  }

  function priceDecimals(val) {
    if (!Number.isFinite(val)) return 2;
    const abs = Math.abs(val);
    if (abs >= 100) return 2;
    if (abs >= 1) return 3;
    if (abs >= 0.01) return 4;
    if (abs >= 0.0001) return 6;
    return 8;
  }

  function fmtCoinPrice(val, withDollar = true) {
    if (!Number.isFinite(val)) return "--";
    const abs = Math.abs(val);
    const d = priceDecimals(val);
    const num = abs < 0.0001
      ? val.toFixed(8)
      : val.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
    return withDollar ? `$${num}` : num;
  }

  function fmtCompactVol(val) {
    if (!Number.isFinite(val)) return "--";
    if (val >= 1e9) return `$${(val / 1e9).toFixed(2)}B`;
    if (val >= 1e6) return `$${(val / 1e6).toFixed(1)}M`;
    if (val >= 1e3) return `$${(val / 1e3).toFixed(0)}K`;
    return `$${val.toFixed(0)}`;
  }

  function fmtSignedUSD(val) {
    const r = Math.round(val * 100) / 100;
    return `${r >= 0 ? "+" : "-"}${fmtUSD2.format(Math.abs(r))}`;
  }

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
      // Ignore quota/storage errors
    }
  }

  // Runtime state
  let settings = {
    riskPct: 0.5,
    maxDailyLossPct: 2,
    timeframe: "15m",
    lang: "bi",
    clock24: true,
    soundEnabled: true,
    signalAlerts: true,
    tradeAlerts: true,
  };

  let activeMarket = GOLD_SYMBOL;
  let cryptoProvider = null; // null | "bybit" | "binance_vision"
  let cryptoProviderLabel = "Bybit Public";
  let candlesByMarket = { XAUUSD: { "1m": [], "5m": [], "15m": [], "1h": [] } };

  let marketState = {}; // per symbol: { prevPrice, lastPrice, lastFetchedAt, unchanged, status, sourceLabel }
  let pricePollTimer = null;
  let isFetchingPrice = false;
  let priceFlashTimer = null;
  let tickTimer = null;
  let lastDateKey = "";

  // Top 50 state
  let top50Coins = [];
  let top50Source = "Bybit Public";
  let top50LastUpdated = null;
  let top50Timer = null;
  let top50Search = "";
  let top50Sort = "volume"; // "volume" | "confidence"
  let favorites = [];
  let trendCache = {}; // { [symbol]: { trend, confidence, rsi14, ema9, ema21, spreadPct, signal, fetchedAt } }
  let trendBatchRunning = false;
  let trendBatchGen = 0;
  let scannerRunning = false;
  let seenScannerSignals = new Set();

  // Alerts & Audio
  let currentAlert = null;
  let alertDirection = "above";
  let alertHistory = [];
  let unreadAlertsCount = 0;
  let audioCtx = null;

  // Autopilot & Journals (per market + total)
  let apEnabledByMarket = {};
  let openTradesByMarket = {};
  let journalsByMarket = {};
  let signalsByMarket = {};
  let lastSigKeyByMarket = {};
  let emergencyStopped = false;
  let dailyLossHaltedDay = null;
  let paperBalance = PAPER_INITIAL_BALANCE;
  let journalScope = "ALL"; // "ALL" | "MARKET"

  let activeTab = "market";
  let resetArmed = false;
  let resetTimer = null;

  // Secure Cloudflare Worker backend state (URL ONLY — zero API keys in browser!)
  const EXCHANGE_DEFS = [
    {
      id: "bybit", name: "Bybit", nameFa: "بای‌بیت",
      role: "Testnet + Real (کامل · SL اجباری)",
      defaultNote: "پشتیبانی کامل از Bybit v5 (Testnet و Real). کلیدها فقط در Cloudflare Worker Secrets ذخیره می‌شوند.",
    },
    {
      id: "toobit", name: "Toobit", nameFa: "توبیت",
      role: "فقط خواندن موجودی (Read-Only)",
      defaultNote: "توبیت محیط Testnet/Sandbox اختصاصی ندارد؛ معامله تا پس از تست غیرفعال است.",
    },
    {
      id: "mexc", name: "MEXC", nameFa: "مکسی",
      role: "فقط خواندن موجودی Spot v3 (Read-Only)",
      defaultNote: "MEXC محیط Testnet عمومی برای Spot v3 ندارد و API فیوچرز محدود است؛ معامله غیرفعال است.",
    },
    {
      id: "bingx", name: "BingX", nameFa: "بینگ‌ایکس",
      role: "فقط خواندن موجودی Swap v3 (Read-Only)",
      defaultNote: "دارای دمو VST برای فیوچرز USDT-M؛ در این فاز فقط موجودی خوانده می‌شود.",
    },
    {
      id: "ourbit", name: "Ourbit", nameFa: "اوربیت",
      role: "غیرفعال (مستندات رسمی ناموجود)",
      defaultNote: "مستندات عمومی رسمی REST API و محیط Testnet برای Ourbit یافت نشد؛ هیچ اتصال جعلی ساخته نمی‌شود.",
    },
  ];
  let backendUrl = "";
  let backendHealth = null; // null | { ok, realTradingEnabled, emergencyStop, testnetOrderPassed, exchanges, ... }
  let backendLastError = "";
  let exchangeBalances = {}; // { [id]: { status, equityUsd, availableUsd, error, updatedAt, mode } }
  let realApEnabled = false;
  let realApBusy = false;
  let realAcctTimer = null;
  let realAcctBusy = false;
  let pendingRealTrade = null; // { symbol, side: "Buy" | "Sell" }
  let rtBusy = false;
  let openGuideExchangeId = null;

  function isGlobalGoldSpotClosed(date = new Date()) {
    const day = date.getUTCDay();
    const hour = date.getUTCHours();
    return (day === 5 && hour >= 22) || day === 6 || (day === 0 && hour < 22);
  }

  function ensureMarketBuckets(symbol) {
    if (!candlesByMarket[symbol]) {
      candlesByMarket[symbol] = { "1m": [], "5m": [], "15m": [], "1h": [] };
    }
    if (!marketState[symbol]) {
      marketState[symbol] = {
        prevPrice: null,
        lastPrice: null,
        lastFetchedAt: null,
        unchanged: 0,
        status: symbol === GOLD_SYMBOL ? "unknown" : "open",
        sourceLabel: symbol === GOLD_SYMBOL
          ? (cryptoProvider === "binance_vision" ? "XAUT Binance Vision" : "XAUT Bybit")
          : cryptoProviderLabel,
      };
    }
    if (!Array.isArray(journalsByMarket[symbol])) journalsByMarket[symbol] = [];
    if (!Array.isArray(signalsByMarket[symbol])) signalsByMarket[symbol] = [];
  }

  function isCrypto(symbol) {
    return symbol !== GOLD_SYMBOL;
  }

  function getTimeParts(date, is24) {
    const map = {};
    for (const part of (is24 ? fmtTime24 : fmtTime12).formatToParts(date)) map[part.type] = part.value;
    return map;
  }

  function formatDubaiTime(date, withSec = true) {
    const p = getTimeParts(date, settings.clock24);
    const period = !settings.clock24 && p.dayPeriod ? ` ${p.dayPeriod.toUpperCase()}` : "";
    return withSec ? `${p.hour}:${p.minute}:${p.second}${period}` : `${p.hour}:${p.minute}${period}`;
  }

  function formatDubaiDateFa(date) {
    const p = {};
    for (const part of fmtDateFa.formatToParts(date)) p[part.type] = part.value;
    return `${p.weekday}، ${p.day} ${p.month} ${p.year}`;
  }

  // Init & migrate existing localStorage data cleanly
  function initState() {
    const savedSettings = loadJSON(KEYS.SETTINGS, null);
    if (savedSettings && typeof savedSettings === "object") {
      if ([0.25, 0.5, 1].includes(Number(savedSettings.riskPct))) settings.riskPct = Number(savedSettings.riskPct);
      if ([1, 2, 3, 5].includes(Number(savedSettings.maxDailyLossPct))) settings.maxDailyLossPct = Number(savedSettings.maxDailyLossPct);
      if (TIMEFRAMES[savedSettings.timeframe]) settings.timeframe = savedSettings.timeframe;
      if (["bi", "fa", "en"].includes(savedSettings.lang)) settings.lang = savedSettings.lang;
      if (typeof savedSettings.clock24 === "boolean") settings.clock24 = savedSettings.clock24;
      if (typeof savedSettings.soundEnabled === "boolean") settings.soundEnabled = savedSettings.soundEnabled;
      if (typeof savedSettings.signalAlerts === "boolean") settings.signalAlerts = savedSettings.signalAlerts;
      if (typeof savedSettings.tradeAlerts === "boolean") settings.tradeAlerts = savedSettings.tradeAlerts;
    }

    const savedActive = loadJSON(KEYS.ACTIVE_MARKET, GOLD_SYMBOL);
    if (typeof savedActive === "string" && savedActive.length >= 5) activeMarket = savedActive;

    // Gold candles migration
    const savedGoldTf = loadJSON(KEYS.CANDLES_GOLD, null);
    if (savedGoldTf && typeof savedGoldTf === "object") {
      for (const tf of Object.keys(TIMEFRAMES)) {
        if (Array.isArray(savedGoldTf[tf])) {
          candlesByMarket[GOLD_SYMBOL][tf] = savedGoldTf[tf]
            .filter((c) => c && Number.isFinite(c.t) && Number.isFinite(c.c))
            .slice(-MAX_CANDLES_PER_TF);
        }
      }
    }

    // Balance
    const bal = loadJSON(KEYS.BALANCE, PAPER_INITIAL_BALANCE);
    paperBalance = typeof bal === "number" && Number.isFinite(bal) && bal >= 0 ? Math.round(bal * 100) / 100 : PAPER_INITIAL_BALANCE;

    // Per-market autopilot maps (with legacy migration into XAUUSD)
    const savedAp = loadJSON(KEYS.AP_ENABLED_MAP, null);
    if (savedAp && typeof savedAp === "object") apEnabledByMarket = savedAp;
    else {
      try {
        if (localStorage.getItem(KEYS.LEGACY_AP_ENABLED) === "1") apEnabledByMarket[GOLD_SYMBOL] = true;
      } catch {}
    }

    const savedOpen = loadJSON(KEYS.OPEN_TRADES_MAP, null);
    if (savedOpen && typeof savedOpen === "object") openTradesByMarket = savedOpen;
    else {
      const legOpen = loadJSON(KEYS.LEGACY_OPEN_TRADE, null);
      if (legOpen && legOpen.side) openTradesByMarket[GOLD_SYMBOL] = { ...legOpen, symbol: GOLD_SYMBOL };
    }

    const savedJournals = loadJSON(KEYS.JOURNALS_MAP, null);
    if (savedJournals && typeof savedJournals === "object") journalsByMarket = savedJournals;
    else {
      const legJ = loadJSON(KEYS.LEGACY_JOURNAL, []);
      if (Array.isArray(legJ) && legJ.length > 0) {
        journalsByMarket[GOLD_SYMBOL] = legJ.map((t) => ({ ...t, symbol: t.symbol || GOLD_SYMBOL }));
      }
    }

    const savedSigs = loadJSON(KEYS.SIGNALS_MAP, null);
    if (savedSigs && typeof savedSigs === "object") signalsByMarket = savedSigs;
    else {
      const legS = loadJSON(KEYS.LEGACY_SIGNALS, []);
      if (Array.isArray(legS) && legS.length > 0) {
        signalsByMarket[GOLD_SYMBOL] = legS.map((s) => ({ ...s, symbol: s.symbol || GOLD_SYMBOL }));
      }
    }

    lastSigKeyByMarket = loadJSON(KEYS.LAST_SIG_MAP, {}) || {};

    const savedFavs = loadJSON(KEYS.FAVS, []);
    favorites = Array.isArray(savedFavs) ? savedFavs.filter((x) => typeof x === "string") : [];

    const savedTrendCache = loadJSON(KEYS.TREND_CACHE, {});
    trendCache = savedTrendCache && typeof savedTrendCache === "object" ? savedTrendCache : {};

    const savedBackendUrl = loadJSON(KEYS.BACKEND_URL, "");
    if (typeof savedBackendUrl === "string" && isValidBackendUrl(savedBackendUrl)) {
      backendUrl = savedBackendUrl.replace(/\/+$/, "");
    } else {
      backendUrl = REAL_BYBIT_BACKEND;
      saveJSON(KEYS.BACKEND_URL, backendUrl);
    }
    currentAlert = loadJSON(KEYS.ALERT, null);
    const savedAlertHist = loadJSON(KEYS.ALERT_HISTORY, []);
    alertHistory = Array.isArray(savedAlertHist) ? savedAlertHist.slice(0, MAX_ALERT_HISTORY) : [];

    for (const m of DEFAULT_MARKETS) ensureMarketBuckets(m);
    ensureMarketBuckets(activeMarket);
  }

  function persistSettings() {
    saveJSON(KEYS.SETTINGS, settings);
    try { localStorage.setItem(KEYS.FORMAT, settings.clock24 ? "24" : "12"); } catch {}
  }

  // Audio & Vibration & Global Banner
  function ensureAudio() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    try {
      if (!audioCtx) audioCtx = new AudioCtx();
      if (audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
      return audioCtx;
    } catch { return null; }
  }

  function vibratePhone() {
    if (navigator.vibrate) {
      try { navigator.vibrate([220, 100, 220, 100, 220, 100, 220, 100, 220]); return true; } catch {}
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
    } catch { return false; }
  }

  function showGlobalBanner(kind, title, detail) {
    const b = $("global-banner");
    if (!b) return;
    b.className = `global-banner ${kind}`;
    $("global-banner-title").textContent = title;
    $("global-banner-detail").textContent = detail || "";
    b.hidden = false;
  }

  function logAlertEvent(type, title, detail = "") {
    alertHistory.unshift({ id: Date.now() + Math.random(), type, title, detail, at: new Date().toISOString() });
    if (alertHistory.length > MAX_ALERT_HISTORY) alertHistory = alertHistory.slice(0, MAX_ALERT_HISTORY);
    unreadAlertsCount = Math.min(99, unreadAlertsCount + 1);
    saveJSON(KEYS.ALERT_HISTORY, alertHistory);
    renderAlertHistory();
    updateHomeSnapshot();
  }

  // Timeout fetch helper
  async function fetchJSONWithTimeout(url, timeoutMs = FETCH_TIMEOUT_MS) {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetch(url, { cache: "no-store", signal: ctrl.signal });
      if (!res.ok) {
        const err = new Error(`HTTP ${res.status}`);
        err.status = res.status;
        throw err;
      }
      return await res.json();
    } finally {
      clearTimeout(t);
    }
  }

  // ==================== PUBLIC CRYPTO API (Bybit primary, Binance Vision fallback) ====================
  async function fetchCryptoKlines(symbol, tf, limit = 100) {
    const spec = TIMEFRAMES[tf] || TIMEFRAMES["15m"];

    const tryBybit = async () => {
      const url = `${BYBIT_BASE}/v5/market/kline?category=spot&symbol=${encodeURIComponent(symbol)}&interval=${spec.bybit}&limit=${limit}`;
      const data = await fetchJSONWithTimeout(url);
      if (data?.retCode !== 0 || !Array.isArray(data?.result?.list)) {
        throw new Error("Bybit kline bad payload");
      }
      // Bybit returns newest first -> reverse to chronological
      const rows = [...data.result.list].reverse().map((r) => ({
        t: Number(r[0]),
        o: Number(r[1]),
        h: Number(r[2]),
        l: Number(r[3]),
        c: Number(r[4]),
      })).filter((c) => Number.isFinite(c.t) && Number.isFinite(c.c) && c.c > 0);
      if (rows.length === 0) throw new Error("Empty Bybit klines");
      cryptoProvider = "bybit";
      cryptoProviderLabel = "Bybit Public";
      return { candles: rows, source: "Bybit Public" };
    };

    const tryBinanceVision = async () => {
      const url = `${BINANCE_VISION_BASE}/api/v3/klines?symbol=${encodeURIComponent(symbol)}&interval=${spec.binance}&limit=${limit}`;
      const data = await fetchJSONWithTimeout(url);
      if (!Array.isArray(data) || data.length === 0) throw new Error("Empty Binance Vision klines");
      const rows = data.map((r) => ({
        t: Number(r[0]),
        o: Number(r[1]),
        h: Number(r[2]),
        l: Number(r[3]),
        c: Number(r[4]),
      })).filter((c) => Number.isFinite(c.t) && Number.isFinite(c.c) && c.c > 0);
      if (rows.length === 0) throw new Error("Invalid Binance Vision klines");
      if (!cryptoProvider) {
        cryptoProvider = "binance_vision";
        cryptoProviderLabel = "Binance Vision";
      }
      return { candles: rows, source: "Binance Vision" };
    };

    if (cryptoProvider === "binance_vision") {
      return await tryBinanceVision();
    }
    try {
      return await tryBybit();
    } catch {
      cryptoProvider = "binance_vision";
      cryptoProviderLabel = "Binance Vision";
      return await tryBinanceVision();
    }
  }

  async function fetchCryptoTickerPrice(symbol) {
    const tryBybit = async () => {
      const data = await fetchJSONWithTimeout(`${BYBIT_BASE}/v5/market/tickers?category=spot&symbol=${encodeURIComponent(symbol)}`);
      const row = data?.result?.list?.[0];
      const p = Number(row?.lastPrice);
      const chg = Number(row?.price24hPcnt) * 100;
      if (data?.retCode !== 0 || !Number.isFinite(p) || p <= 0) throw new Error("Bad Bybit ticker");
      cryptoProvider = "bybit";
      cryptoProviderLabel = "Bybit Public";
      return { price: p, change24hPct: Number.isFinite(chg) ? chg : null, source: "Bybit Public" };
    };
    const tryBinance = async () => {
      const data = await fetchJSONWithTimeout(`${BINANCE_VISION_BASE}/api/v3/ticker/24hr?symbol=${encodeURIComponent(symbol)}`);
      const p = Number(data?.lastPrice);
      const chg = Number(data?.priceChangePercent);
      if (!Number.isFinite(p) || p <= 0) throw new Error("Bad Binance ticker");
      return { price: p, change24hPct: Number.isFinite(chg) ? chg : null, source: "Binance Vision" };
    };

    if (cryptoProvider === "binance_vision") return await tryBinance();
    try {
      return await tryBybit();
    } catch {
      cryptoProvider = "binance_vision";
      cryptoProviderLabel = "Binance Vision";
      return await tryBinance();
    }
  }

  async function fetchTop50Tickers() {
    const tryBybit = async () => {
      const data = await fetchJSONWithTimeout(`${BYBIT_BASE}/v5/market/tickers?category=spot`, 9000);
      if (data?.retCode !== 0 || !Array.isArray(data?.result?.list)) throw new Error("Bad Bybit tickers");
      const list = data.result.list
        .filter((x) => {
          if (typeof x.symbol !== "string" || !x.symbol.endsWith("USDT")) return false;
          const p = Number(x.lastPrice);
          const chg = Number(x.price24hPcnt) * 100;
          const vol = Number(x.turnover24h);
          return vol > 0 && p > 0 && !isExcludedToken(x.symbol, p, chg);
        })
        .map((x) => ({
          symbol: x.symbol,
          price: Number(x.lastPrice),
          changePct: Number(x.price24hPcnt) * 100,
          turnover: Number(x.turnover24h),
        }))
        .sort((a, b) => b.turnover - a.turnover)
        .slice(0, 50)
        .map((c, idx) => ({ ...c, rank: idx + 1 }));
      cryptoProvider = "bybit";
      cryptoProviderLabel = "Bybit Public";
      return { coins: list, source: "Bybit Public" };
    };

    const tryBinance = async () => {
      const data = await fetchJSONWithTimeout(`${BINANCE_VISION_BASE}/api/v3/ticker/24hr`, 9000);
      if (!Array.isArray(data)) throw new Error("Bad Binance 24hr tickers");
      const list = data
        .filter((x) => {
          if (typeof x.symbol !== "string" || !x.symbol.endsWith("USDT")) return false;
          const p = Number(x.lastPrice);
          const chg = Number(x.priceChangePercent);
          const vol = Number(x.quoteVolume);
          return vol > 0 && p > 0 && !isExcludedToken(x.symbol, p, chg);
        })
        .map((x) => ({
          symbol: x.symbol,
          price: Number(x.lastPrice),
          changePct: Number(x.priceChangePercent),
          turnover: Number(x.quoteVolume),
        }))
        .sort((a, b) => b.turnover - a.turnover)
        .slice(0, 50)
        .map((c, idx) => ({ ...c, rank: idx + 1 }));
      cryptoProvider = "binance_vision";
      cryptoProviderLabel = "Binance Vision";
      return { coins: list, source: "Binance Vision" };
    };

    if (cryptoProvider === "binance_vision") return await tryBinance();
    try {
      return await tryBybit();
    } catch {
      cryptoProvider = "binance_vision";
      cryptoProviderLabel = "Binance Vision";
      return await tryBinance();
    }
  }

  // ==================== INDICATORS & SIGNAL ENGINE ====================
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

  function getTfIndicators(symbol, tf) {
    ensureMarketBuckets(symbol);
    const arr = candlesByMarket[symbol][tf] || [];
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
    const st = marketState[symbol];
    const spreadPct = ema9 !== null && ema21 !== null && ema21 !== 0 ? (Math.abs(ema9 - ema21) / ema21) * 100 : 0;
    let trend = "none";
    if (ema9 !== null && ema21 !== null) {
      if (ema9 > ema21) trend = spreadPct < NEUTRAL_SPREAD_PCT ? "up_weak" : "up";
      else if (ema9 < ema21) trend = spreadPct < NEUTRAL_SPREAD_PCT ? "down_weak" : "down";
    }
    return { count: len, ema9, prevEma9, ema21, prevEma21, rsi14, ema9Series, ema21Series, rsiSeries, trend, spreadPct };
  }

  // Exact 15m Trend + Confidence (0/3 .. 3/3) calculation used for BOTH Top 50 rows & Scanner!
  // Conditions:
  //   1) EMA trend direction (EMA 9 > EMA 21 Bullish, EMA 9 < EMA 21 Bearish)
  //   2) RSI confirmation (Bullish 50-70, Bearish 30-50)
  //   3) Price above/below EMA 21 (Bullish price > EMA21, Bearish price < EMA21)
  function computeTrendConfidenceFromCandles(candles15m, change24hPct = null) {
    if (!Array.isArray(candles15m) || candles15m.length < 21) return null;
    const closes = candles15m.map((c) => c.c);
    const ema9Arr = computeEMASeries(closes, 9);
    const ema21Arr = computeEMASeries(closes, 21);
    const rsiArr = computeRSISeries(closes, 14);
    const ema9 = ema9Arr[ema9Arr.length - 1];
    const ema21 = ema21Arr[ema21Arr.length - 1];
    const rsi14 = rsiArr[rsiArr.length - 1];
    const lastPrice = closes[closes.length - 1];
    if (ema9 === null || ema21 === null || rsi14 === null || !Number.isFinite(lastPrice)) return null;

    const spreadPct = ema21 !== 0 ? (Math.abs(ema9 - ema21) / ema21) * 100 : 0;
    const isOverbought = rsi14 > 70;
    const isOversold = rsi14 < 30;
    let trend = "neutral";
    let noteFa = "";
    let confidence = 0;

    if (spreadPct < NEUTRAL_SPREAD_PCT) {
      trend = "neutral";
      confidence = ema9 !== ema21 ? 1 : 0;
      noteFa = "فاصله EMA کمتر از 0.1% — روند ضعیف/خنثی";
    } else if (ema9 > ema21) {
      trend = "up";
      if (isOverbought) {
        confidence = 1;
        noteFa = "اشباع خرید (RSI > 70) — مجاز به BUY نیست";
      } else {
        if (spreadPct >= MIN_EMA_SPREAD_PCT) confidence += 1;
        if (rsi14 >= 52 && rsi14 <= 68) confidence += 1;
        if (lastPrice > ema21) confidence += 1;
        if (Number.isFinite(change24hPct) && change24hPct < 0) {
          confidence = Math.max(1, confidence - 1);
          noteFa = "روند ۱۵ دقیقه‌ای صعودی ولی روزانه منفی";
        }
      }
    } else if (ema9 < ema21) {
      trend = "down";
      if (isOversold) {
        confidence = 1;
        noteFa = "اشباع فروش (RSI < 30) — مجاز به SELL نیست";
      } else {
        if (spreadPct >= MIN_EMA_SPREAD_PCT) confidence += 1;
        if (rsi14 >= 32 && rsi14 <= 48) confidence += 1;
        if (lastPrice < ema21) confidence += 1;
        if (Number.isFinite(change24hPct) && change24hPct > 0) {
          confidence = Math.max(1, confidence - 1);
          noteFa = "روند ۱۵ دقیقه‌ای نزولی ولی روزانه مثبت";
        }
      }
    }

    const canBuy = trend === "up" && !isOverbought && confidence === 3 && spreadPct >= MIN_EMA_SPREAD_PCT;
    const canSell = trend === "down" && !isOversold && confidence === 3 && spreadPct >= MIN_EMA_SPREAD_PCT;
    const signal = canBuy ? "BUY" : canSell ? "SELL" : "WAIT";

    return {
      trend,
      confidence,
      rsi14,
      ema9,
      ema21,
      lastPrice,
      spreadPct,
      isOverbought,
      isOversold,
      noteFa,
      signal,
      fetchedAt: Date.now(),
    };
  }

  function computeStopDistance(symbol, price, tf) {
    ensureMarketBuckets(symbol);
    const arr = (candlesByMarket[symbol][tf] || []).slice(-14);
    let sum = 0;
    for (const c of arr) sum += Math.max(0, c.h - c.l);
    const avgRange = arr.length > 0 ? sum / arr.length : 0;
    const minPct = symbol === GOLD_SYMBOL ? 0.0015 : 0.005; // 0.15% gold, 0.5% crypto
    return Math.max(price * minPct, avgRange * 1.5);
  }

  function evaluateSignal(symbol, price) {
    ensureMarketBuckets(symbol);
    const st = marketState[symbol];
    const ind15 = getTfIndicators(symbol, "15m");
    const indTf = getTfIndicators(symbol, settings.timeframe);
    const marketOpen = st.status !== "error";
    const trend15Up = ind15.trend === "up";
    const trend15UpWeak = ind15.trend === "up_weak";
    const trend15Down = ind15.trend === "down";
    const trend15DownWeak = ind15.trend === "down_weak";
    const anyTrend15 = trend15Up || trend15UpWeak || trend15Down || trend15DownWeak;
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
    if (anyTrend15) conditionsMet += 1;
    if ((trend15Up && crossedUp && rsiBuyOk) || (trend15Down && crossedDown && rsiSellOk)) conditionsMet += 1;

    if (buySignal || sellSignal) {
      const side = buySignal ? "BUY" : "SELL";
      const slDist = computeStopDistance(symbol, price, settings.timeframe);
      const sl = side === "BUY" ? price - slDist : price + slDist;
      const tp1 = side === "BUY" ? price + slDist * TP1_R : price - slDist * TP1_R;
      const tp2 = side === "BUY" ? price + slDist * TP2_R : price - slDist * TP2_R;
      const reasonFa =
        side === "BUY"
          ? `روند 15m صعودی (EMA9 > EMA21)، تقاطع صعودی EMA روی ${settings.timeframe} و RSI=${indTf.rsi14.toFixed(1)} در محدوده خرید (50-70).`
          : `روند 15m نزولی (EMA9 < EMA21)، تقاطع نزولی EMA روی ${settings.timeframe} و RSI=${indTf.rsi14.toFixed(1)} در محدوده فروش (30-50).`;
      const arr = candlesByMarket[symbol][settings.timeframe];
      const candleTime = arr.length > 0 ? arr[arr.length - 1].t : 0;

      return {
        symbol, action: side, conditionsMet: 3, marketOpen: true, trendReady: true,
        trend15: ind15.trend, entryReady: true, entry: price, sl, tp1, tp2, slDist,
        rr: `1:${TP1_R} / 1:${TP2_R}`, reasonFa, candleKey: `${symbol}:${settings.timeframe}:${candleTime}:${side}`,
        ind15, indTf,
      };
    }

    let reasonFa = "در انتظار تقاطع معتبر EMA9/EMA21 با تأیید RSI 14.";
    if (symbol === GOLD_SYMBOL && isGlobalGoldSpotClosed() && !crossedUp && !crossedDown) {
      reasonFa = `بازار جهانی طلا بسته است (XAUT شبانه‌روزی فعال است). وضعیت روند: ${trend15Up ? "صعودی" : trend15UpWeak ? "صعودی ضعیف" : trend15Down ? "نزولی" : trend15DownWeak ? "نزولی ضعیف" : "خنثی"} — در انتظار تقاطع معتبر EMA.`;
    } else if (!marketOpen) {
      reasonFa = "در حال بررسی باز بودن بازار و دریافت قیمت واقعی.";
    } else if (!trend15Ready) {
      reasonFa = "در حال دریافت کندل‌های واقعی 15m برای محاسبه فیلتر روند…";
    } else if (!entryReady) {
      reasonFa = `در حال دریافت کندل‌های واقعی ${settings.timeframe} برای محاسبه تقاطع EMA و RSI 14…`;
    } else if (ind15.trend === "none") {
      reasonFa = "روند 15m خنثی است (EMA9 برابر EMA21).";
    } else if (trend15UpWeak) {
      reasonFa = `روند 15m صعودی ضعیف است (فاصله EMA کمتر از 0.1%، RSI: ${indTf.rsi14.toFixed(1)}). منتظر حرکت قوی‌تر.`;
    } else if (trend15DownWeak) {
      reasonFa = `روند 15m نزولی ضعیف است (فاصله EMA کمتر از 0.1%، RSI: ${indTf.rsi14.toFixed(1)}). منتظر حرکت قوی‌تر.`;
    } else if (trend15Up && !crossedUp) {
      reasonFa = `روند 15m صعودی است، اما تقاطع صعودی EMA روی ${settings.timeframe} رخ نداده (RSI: ${indTf.rsi14.toFixed(1)}).`;
    } else if (trend15Down && !crossedDown) {
      reasonFa = `روند 15m نزولی است، اما تقاطع نزولی EMA روی ${settings.timeframe} رخ نداده (RSI: ${indTf.rsi14.toFixed(1)}).`;
    } else if (crossedUp && !rsiBuyOk) {
      reasonFa = `تقاطع صعودی رخ داد اما RSI=${indTf.rsi14.toFixed(1)} خارج از محدوده 50 تا 70 است.`;
    } else if (crossedDown && !rsiSellOk) {
      reasonFa = `تقاطع نزولی رخ داد اما RSI=${indTf.rsi14.toFixed(1)} خارج از محدوده 30 تا 50 است.`;
    }

    return {
      symbol, action: "WAIT", conditionsMet, marketOpen, trendReady: trend15Ready,
      trend15: ind15.trend, entryReady, entry: null, sl: null, tp1: null, tp2: null, slDist: null,
      rr: `1:${TP1_R} / 1:${TP2_R}`, reasonFa, candleKey: null, ind15, indTf,
    };
  }

  // ==================== STATISTICS (PER MARKET & TOTAL) ====================
  function getAllClosedTrades() {
    const all = [];
    for (const [sym, arr] of Object.entries(journalsByMarket)) {
      if (!Array.isArray(arr)) continue;
      for (const t of arr) all.push({ ...t, symbol: t.symbol || sym });
    }
    return all.sort((a, b) => Date.parse(b.closedAt || "") - Date.parse(a.closedAt || ""));
  }

  function computeStatsForList(list) {
    const total = list.length;
    let wins = 0;
    let grossWin = 0;
    let grossLoss = 0;
    let peak = PAPER_INITIAL_BALANCE;
    let maxDDPct = 0;

    const chron = [...list].reverse();
    let eq = PAPER_INITIAL_BALANCE;
    const curve = [PAPER_INITIAL_BALANCE];
    for (const t of chron) {
      const p = Number(t.pnl) || 0;
      eq = Math.round((eq + p) * 100) / 100;
      curve.push(eq);
      if (eq > peak) peak = eq;
      const dd = peak > 0 ? ((peak - eq) / peak) * 100 : 0;
      if (dd > maxDDPct) maxDDPct = dd;
      if (p > 0) { wins += 1; grossWin += p; }
      else if (p < 0) { grossLoss += Math.abs(p); }
    }

    const winRate = total > 0 ? (wins / total) * 100 : null;
    const profitFactor = grossLoss > 0 ? grossWin / grossLoss : grossWin > 0 ? Infinity : null;

    const nowMs = Date.now();
    const weekAgoMs = nowMs - 7 * 24 * 60 * 60 * 1000;
    const todayKey = fmtIsoDay.format(new Date(nowMs));
    let weeklyTrades = 0;
    let weeklyPnl = 0;
    let todayPnl = 0;

    for (const t of list) {
      const ms = Date.parse(t.closedAt || "");
      const pnl = Number(t.pnl) || 0;
      if (Number.isFinite(ms)) {
        if (ms >= weekAgoMs) { weeklyTrades += 1; weeklyPnl += pnl; }
        if (fmtIsoDay.format(new Date(ms)) === todayKey) todayPnl += pnl;
      }
    }

    return {
      total, wins, winRate, profitFactor, maxDDPct,
      weeklyTrades, weeklyPnl: Math.round(weeklyPnl * 100) / 100,
      todayPnl: Math.round(todayPnl * 100) / 100, curve, todayKey,
    };
  }

  // Risk calculator
  function calculatePositionSize(balance, riskPct, entry, sl) {
    if (!Number.isFinite(balance) || balance <= 0) return { error: "موجودی نامعتبر / Invalid balance" };
    if (!Number.isFinite(riskPct) || riskPct <= 0) return { error: "درصد ریسک نامعتبر / Invalid risk %" };
    if (!Number.isFinite(entry) || entry <= 0) return { error: "قیمت ورود نامعتبر / Invalid entry" };
    if (!Number.isFinite(sl) || sl <= 0) return { error: "حد ضرر الزامی است / Stop Loss required" };
    const dist = Math.abs(entry - sl);
    if (dist <= 0) return { error: "حد ضرر نباید برابر ورود باشد / SL cannot equal Entry" };

    const maxLoss = balance * (riskPct / 100);
    const units = maxLoss / dist;
    const lots = units / XAU_LOT_OUNCES;
    const isBuy = entry > sl;
    return {
      error: null, maxLoss, ounces: units, lots, dist,
      tp1: isBuy ? entry + dist * TP1_R : entry - dist * TP1_R,
      tp2: isBuy ? entry + dist * TP2_R : entry - dist * TP2_R,
    };
  }

  // Paper Trading Execution (Per Market)
  function openPaperTradeFromSignal(symbol, sig, fetchedAt) {
    ensureMarketBuckets(symbol);
    if (openTradesByMarket[symbol] || !sig || sig.action === "WAIT") return;
    if (symbol === GOLD_SYMBOL && marketState[symbol].status !== "open") return;
    if (!Number.isFinite(sig.sl) || Math.abs(sig.entry - sig.sl) <= 0) return;

    const totalStats = computeStatsForList(getAllClosedTrades());
    const dailyLimitDollars = Math.round(paperBalance * (settings.maxDailyLossPct / 100) * 100) / 100;
    if (totalStats.todayPnl <= -dailyLimitDollars) {
      haltForDailyLoss(totalStats.todayPnl, dailyLimitDollars, totalStats.todayKey);
      return;
    }

    const riskAmount = Math.round(paperBalance * (settings.riskPct / 100) * 100) / 100;
    const slDist = Math.abs(sig.entry - sig.sl);
    const units = riskAmount / slDist;

    const trade = {
      id: Date.now(), symbol, side: sig.action,
      entry: sig.entry, sl: sig.sl, tp1: sig.tp1, tp2: sig.tp2,
      units, riskAmount, reasonFa: sig.reasonFa, timeframe: settings.timeframe,
      openedAt: fetchedAt.toISOString(),
    };
    openTradesByMarket[symbol] = trade;
    lastSigKeyByMarket[symbol] = sig.candleKey;
    saveJSON(KEYS.OPEN_TRADES_MAP, openTradesByMarket);
    saveJSON(KEYS.LAST_SIG_MAP, lastSigKeyByMarket);

    if (settings.tradeAlerts) {
      playBeeps(3);
      showGlobalBanner(sig.action === "BUY" ? "green" : "red", `${symbol} ${sig.action} باز شد / Opened`, `Entry ${fmtCoinPrice(trade.entry)} · SL ${fmtCoinPrice(trade.sl)} · TP1 ${fmtCoinPrice(trade.tp1)}`);
    }
    logAlertEvent("trade", `${symbol} ${sig.action} باز شد`, `Entry ${fmtCoinPrice(trade.entry)} | SL ${fmtCoinPrice(trade.sl)}`);
  }

  function closePaperTrade(symbol, exitPrice, reason, closedAt) {
    const trade = openTradesByMarket[symbol];
    if (!trade) return;
    const rawPnl = trade.side === "BUY" ? (exitPrice - trade.entry) * trade.units : (trade.entry - exitPrice) * trade.units;
    const pnl = Math.round(rawPnl * 100) / 100;
    paperBalance = Math.max(0, Math.round((paperBalance + pnl) * 100) / 100);

    ensureMarketBuckets(symbol);
    journalsByMarket[symbol].unshift({
      id: trade.id || Date.now(), symbol, side: trade.side,
      entry: trade.entry, exit: exitPrice, tp1: trade.tp1, tp2: trade.tp2, sl: trade.sl,
      pnl, reason, entryReason: trade.reasonFa || "",
      openedAt: trade.openedAt, closedAt: closedAt.toISOString(), balanceAfter: paperBalance,
    });
    if (journalsByMarket[symbol].length > MAX_JOURNAL_PER_MKT) {
      journalsByMarket[symbol] = journalsByMarket[symbol].slice(0, MAX_JOURNAL_PER_MKT);
    }

    delete openTradesByMarket[symbol];
    saveJSON(KEYS.OPEN_TRADES_MAP, openTradesByMarket);
    saveJSON(KEYS.BALANCE, paperBalance);
    saveJSON(KEYS.JOURNALS_MAP, journalsByMarket);

    if (settings.tradeAlerts) {
      playBeeps(3);
      showGlobalBanner(pnl >= 0 ? "green" : "red", `${symbol} بسته شد (${reason})`, `${fmtSignedUSD(pnl)} · Balance ${fmtUSD2.format(paperBalance)}`);
    }
    logAlertEvent("trade", `${symbol} ${trade.side} بسته شد (${reason})`, `${fmtSignedUSD(pnl)} | Exit ${fmtCoinPrice(exitPrice)}`);

    const totalStats = computeStatsForList(getAllClosedTrades());
    const dailyLimitDollars = Math.round(paperBalance * (settings.maxDailyLossPct / 100) * 100) / 100;
    if (totalStats.todayPnl <= -dailyLimitDollars) {
      haltForDailyLoss(totalStats.todayPnl, dailyLimitDollars, totalStats.todayKey);
    }
  }

  function haltForDailyLoss(todayPnl, limitDollars, todayKey) {
    apEnabledByMarket = {};
    dailyLossHaltedDay = todayKey;
    saveJSON(KEYS.AP_ENABLED_MAP, apEnabledByMarket);
    playBeeps(5);
    showGlobalBanner("red", "سقف ضرر روزانه پر شد / Daily Loss Limit Hit", `Today ${fmtSignedUSD(todayPnl)} ≤ -${fmtUSD2.format(limitDollars)}`);
    logAlertEvent("risk", "سقف ضرر روزانه / Daily Loss Limit", `Today ${fmtSignedUSD(todayPnl)}`);
  }

  function recordSignalAndUpdate(symbol, sig, price, fetchedAt) {
    ensureMarketBuckets(symbol);
    const list = signalsByMarket[symbol];
    let changed = false;
    for (const s of list) {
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
    if (sig.action !== "WAIT" && sig.candleKey && !list.some((s) => s.candleKey === sig.candleKey)) {
      list.unshift({
        id: Date.now(), symbol, candleKey: sig.candleKey, side: sig.action,
        entry: sig.entry, sl: sig.sl, tp1: sig.tp1, tp2: sig.tp2,
        reasonFa: sig.reasonFa, timeframe: settings.timeframe,
        at: fetchedAt.toISOString(), status: "Open", result: null, closedAt: null,
      });
      if (list.length > MAX_SIGNALS_PER_MKT) signalsByMarket[symbol] = list.slice(0, MAX_SIGNALS_PER_MKT);
      changed = true;
      if (settings.signalAlerts) {
        playBeeps(3);
        showGlobalBanner(sig.action === "BUY" ? "green" : "red", `سیگنال جدید ${symbol}: ${sig.action === "BUY" ? "خرید BUY" : "فروش SELL"}`, `Entry ${fmtCoinPrice(sig.entry)} · SL ${fmtCoinPrice(sig.sl)}`);
      }
      logAlertEvent("signal", `سیگنال ${symbol} ${sig.action}`, `Entry ${fmtCoinPrice(sig.entry)} | ${settings.timeframe}`);
    }
    if (changed) saveJSON(KEYS.SIGNALS_MAP, signalsByMarket);
  }

  // Price Alert
  function checkPriceAlert(symbol, price, fetchedAt) {
    if (!currentAlert || currentAlert.triggered) return;
    const alertSym = currentAlert.symbol || GOLD_SYMBOL;
    if (alertSym !== symbol) return;
    const hit = currentAlert.direction === "above" ? price >= currentAlert.target : price <= currentAlert.target;
    if (hit) {
      currentAlert = { ...currentAlert, triggered: true, triggeredAt: fetchedAt.toISOString(), triggeredPrice: price };
      saveJSON(KEYS.ALERT, currentAlert);
      playBeeps(5);
      showGlobalBanner(currentAlert.direction, `آلارم قیمت ${symbol} فعال شد`, `${fmtCoinPrice(price)} ${currentAlert.direction === "above" ? "≥" : "≤"} ${fmtCoinPrice(currentAlert.target)}`);
      logAlertEvent("price", `آلارم قیمت ${symbol}`, `${fmtCoinPrice(price)} (Target ${fmtCoinPrice(currentAlert.target)})`);
      renderAlertUI();
    }
  }

  // ==================== CANVAS CHARTS ====================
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

    ensureMarketBuckets(activeMarket);
    const tf = settings.timeframe;
    const arr = candlesByMarket[activeMarket][tf] || [];
    const total = arr.length;
    const ind = getTfIndicators(activeMarket, tf);
    const openTrade = openTradesByMarket[activeMarket] || null;

    const st = marketState[activeMarket];
    const srcEl = $("chart-source-label");
    if (srcEl) {
      const defaultSrc = activeMarket === GOLD_SYMBOL
        ? (cryptoProvider === "binance_vision" ? "XAUT Binance Vision" : "XAUT Bybit")
        : cryptoProviderLabel;
      srcEl.textContent = `منبع نمودار: ${st?.sourceLabel || defaultSrc}`;
    }

    $("chart-count-badge").textContent = total < MIN_CHART_CANDLES ? "در حال محاسبه" : `${total} کندل (${tf})`;
    $("legend-trade").hidden = !openTrade;

    if (total < MIN_CHART_CANDLES) {
      empty.hidden = false;
      canvas.hidden = true;
      $("chart-empty-count").textContent = `در حال دریافت کندل‌های واقعی (${activeMarket} · ${tf})`;
      if (rsiCanvas && rsiWait) {
        rsiCanvas.hidden = true;
        rsiWait.hidden = false;
        rsiReadout.textContent = ind.rsi14 !== null ? ind.rsi14.toFixed(1) : "در حال محاسبه";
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

    const pad = { top: 14, right: 72, bottom: 24, left: 6 };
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
      if (visEma9[i] !== null) { minP = Math.min(minP, visEma9[i]); maxP = Math.max(maxP, visEma9[i]); }
      if (visEma21[i] !== null) { minP = Math.min(minP, visEma21[i]); maxP = Math.max(maxP, visEma21[i]); }
    }
    if (openTrade) {
      minP = Math.min(minP, openTrade.entry, openTrade.sl, openTrade.tp1);
      maxP = Math.max(maxP, openTrade.entry, openTrade.sl, openTrade.tp1);
    }
    if (!Number.isFinite(minP) || !Number.isFinite(maxP)) return;

    let span = maxP - minP;
    if (span <= Math.max(1e-8, maxP * 0.00001)) {
      const bump = Math.max(0.0001, maxP * 0.001);
      minP -= bump;
      maxP += bump;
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
    const bodyW = Math.max(3.5, Math.min(16, slotW * 0.64));
    const toX = (i) => pad.left + slotW * i + slotW * 0.5;

    // Grid
    ctx.font = '500 9px "IBM Plex Mono", monospace';
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    const lastPreviewY = toY(visible[n - 1].c);
    for (let g = 0; g <= 2; g += 1) {
      const val = maxP - (span * g) / 2;
      const y = toY(val);
      ctx.strokeStyle = "#1f2430";
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath(); ctx.moveTo(pad.left, y); ctx.lineTo(pad.left + plotW, y); ctx.stroke();
      ctx.setLineDash([]);
      if (Math.abs(y - lastPreviewY) >= 22) {
        ctx.fillStyle = "#c7d2fe";
        ctx.fillText(fmtCoinPrice(val, false), pad.left + plotW + 5, y);
      }
    }

    if (openTrade) {
      const drawLvl = (val, col, dash, tag) => {
        const y = toY(val);
        ctx.strokeStyle = col;
        ctx.lineWidth = 1.2;
        ctx.setLineDash(dash);
        ctx.beginPath(); ctx.moveTo(pad.left, y); ctx.lineTo(pad.left + plotW, y); ctx.stroke();
        ctx.setLineDash([]);
        const tw = 64;
        const th = 13;
        const tx = pad.left + plotW + 3;
        const ty = Math.max(2, Math.min(cssH - pad.bottom - th, y - th / 2));
        ctx.fillStyle = col;
        roundRectPath(ctx, tx, ty, tw, th, 3);
        ctx.fill();
        ctx.fillStyle = "#0b0c0f";
        ctx.font = '700 8px "IBM Plex Mono", monospace';
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(`${tag} ${fmtCoinPrice(val, false)}`, tx + tw / 2, ty + th / 2 + 0.5);
      };
      drawLvl(openTrade.tp1, "#22c55e", [5, 3], "TP");
      drawLvl(openTrade.sl, "#ef4444", [5, 3], "SL");
      drawLvl(openTrade.entry, "#d4af37", [2, 3], "ENT");
    }

    // Candlesticks
    for (let i = 0; i < n; i += 1) {
      const c = visible[i];
      const x = toX(i);
      const col = c.c >= c.o ? "#22c55e" : "#ef4444";
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.15;
      ctx.beginPath(); ctx.moveTo(x, toY(c.h)); ctx.lineTo(x, toY(c.l)); ctx.stroke();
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

    // Last price pill
    const lastC = visible[n - 1];
    const lastY = toY(lastC.c);
    const lCol = lastC.c >= lastC.o ? "#22c55e" : "#ef4444";
    ctx.strokeStyle = lCol;
    ctx.lineWidth = 1;
    ctx.setLineDash([2, 2]);
    ctx.beginPath(); ctx.moveTo(pad.left, lastY); ctx.lineTo(pad.left + plotW, lastY); ctx.stroke();
    ctx.setLineDash([]);

    const pw = 66;
    const ph = 18;
    const px = pad.left + plotW + 2;
    const py = Math.max(2, Math.min(cssH - pad.bottom - ph, lastY - ph / 2));
    ctx.fillStyle = lCol;
    roundRectPath(ctx, px, py, pw, ph, 4);
    ctx.fill();
    ctx.fillStyle = "#0b0c0f";
    ctx.font = '700 9px "IBM Plex Mono", monospace';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(fmtCoinPrice(lastC.c, false), px + pw / 2, py + ph / 2 + 0.5);

    // Time labels
    ctx.fillStyle = "#727786";
    ctx.font = '500 9px "IBM Plex Mono", monospace';
    ctx.textBaseline = "top";
    const maxLabels = Math.min(n, Math.max(2, Math.floor(plotW / 66)));
    for (let i = 0; i < maxLabels; i += 1) {
      const idx = maxLabels === 1 ? 0 : Math.round((i * (n - 1)) / (maxLabels - 1));
      const lbl = formatDubaiTime(new Date(visible[idx].t), false);
      ctx.textAlign = i === 0 ? "left" : i === maxLabels - 1 ? "right" : "center";
      ctx.fillText(lbl, i === 0 ? pad.left : i === maxLabels - 1 ? pad.left + plotW : toX(idx), pad.top + plotH + 7);
    }

    // RSI 14 Panel
    if (rsiCanvas && rsiWait) {
      const visRsi = ind.rsiSeries.slice(startIdx);
      if (ind.rsi14 === null) {
        rsiCanvas.hidden = true;
        rsiWait.hidden = false;
        rsiReadout.textContent = "در حال محاسبه";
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
            rc.beginPath(); rc.moveTo(rp.left, ry(lvl)); rc.lineTo(rp.left + rwPlot, ry(lvl)); rc.stroke();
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

  function renderHomeMiniChart() {
    const canvas = $("home-mini-canvas");
    const loading = $("home-mini-loading");
    if (!canvas) return;
    ensureMarketBuckets(GOLD_SYMBOL);
    const arr = (candlesByMarket[GOLD_SYMBOL]["15m"] || []).slice(-24);
    if (arr.length < 3) {
      canvas.hidden = true;
      if (loading) loading.hidden = false;
      return;
    }
    if (loading) loading.hidden = true;
    canvas.hidden = false;

    const w = Math.max(140, Math.floor(canvas.parentElement?.clientWidth || 180));
    const h = 76;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const closes = arr.map((c) => c.c);
    const ema9 = computeEMASeries(closes, 9);
    const ema21 = computeEMASeries(closes, 21);
    let minP = Math.min(...arr.map((c) => c.l));
    let maxP = Math.max(...arr.map((c) => c.h));
    if (maxP - minP < 0.01) { minP -= 0.5; maxP += 0.5; }
    const pad = (maxP - minP) * 0.14;
    minP -= pad; maxP += pad;
    const toY = (v) => 4 + ((maxP - v) / (maxP - minP)) * (h - 8);
    const step = w / arr.length;
    const bw = Math.max(2, step * 0.58);

    arr.forEach((c, i) => {
      const x = step * i + step * 0.5;
      const col = c.c >= c.o ? "#4ade80" : "#f87171";
      ctx.strokeStyle = col;
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x, toY(c.h)); ctx.lineTo(x, toY(c.l)); ctx.stroke();
      const top = Math.min(toY(c.o), toY(c.c));
      ctx.fillStyle = col;
      ctx.fillRect(x - bw / 2, top, bw, Math.max(1.5, Math.abs(toY(c.c) - toY(c.o))));
    });

    const drawEma = (series, col) => {
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      let started = false;
      series.forEach((v, i) => {
        if (v === null) return;
        const x = step * i + step * 0.5;
        if (!started) { ctx.moveTo(x, toY(v)); started = true; }
        else ctx.lineTo(x, toY(v));
      });
      if (started) ctx.stroke();
    };
    drawEma(ema9, "#60a5fa");
    drawEma(ema21, "#fb923c");

    const ind15 = getTfIndicators(GOLD_SYMBOL, "15m");
    if ($("home-mini-ema")) {
      $("home-mini-ema").textContent = ind15.ema9 && ind15.ema21 ? (ind15.ema9 > ind15.ema21 ? "EMA ↑" : "EMA ↓") : "EMA 9/21";
    }
    if ($("home-mini-rsi")) {
      $("home-mini-rsi").textContent = ind15.rsi14 !== null ? `RSI ${ind15.rsi14.toFixed(0)}` : "RSI --";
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

    const baseY = toY(PAPER_INITIAL_BALANCE);
    ctx.strokeStyle = "#2b303c";
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);
    ctx.beginPath(); ctx.moveTo(p.left, baseY); ctx.lineTo(p.left + pw, baseY); ctx.stroke();
    ctx.setLineDash([]);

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

  // ==================== UI RENDERERS ====================
  function renderMarketSelector() {
    document.querySelectorAll(".mkt-pill[data-market]").forEach((btn) => {
      if (btn.id === "custom-market-pill") return;
      const active = btn.dataset.market === activeMarket;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-selected", String(active));
    });

    const customBtn = $("custom-market-pill");
    if (DEFAULT_MARKETS.includes(activeMarket)) {
      customBtn.hidden = true;
    } else {
      const info = coinNameInfo(activeMarket);
      customBtn.hidden = false;
      customBtn.dataset.market = activeMarket;
      customBtn.classList.add("active");
      customBtn.setAttribute("aria-selected", "true");
      $("custom-market-fa").textContent = info.fa;
      $("custom-market-sym").textContent = activeMarket;
    }

    const info = coinNameInfo(activeMarket);
    $("active-symbol-tag").textContent = activeMarket === GOLD_SYMBOL ? "XAU / USD" : activeMarket;
    $("signal-symbol-tag").textContent = activeMarket;
    $("ap-market-sym").textContent = activeMarket;
    $("calc-symbol-tag").textContent = activeMarket;
    $("scope-market-btn").textContent = activeMarket;
    $("live-card-title").textContent = `قیمت زنده ${info.fa} / Live ${info.en}`;
    $("chart-card-title").textContent = `نمودار ${info.fa} / ${info.en} Chart`;
  }

  function updateHomeSnapshot() {
    const bellBadge = $("bell-badge");
    if (bellBadge) {
      if (unreadAlertsCount > 0) {
        bellBadge.textContent = String(Math.min(unreadAlertsCount, 99));
        bellBadge.hidden = false;
      } else {
        bellBadge.hidden = true;
      }
    }
    if ($("topbar-paper-chip")) {
      $("topbar-paper-chip").textContent = `Paper $${paperBalance.toFixed(0)}`;
    }
    renderHomeMiniChart();
    const xauPrice = marketState[GOLD_SYMBOL]?.lastPrice;
    const btcFromTop = top50Coins.find((c) => c.symbol === "BTCUSDT")?.price;
    const btcPrice = marketState["BTCUSDT"]?.lastPrice ?? btcFromTop;
    if ($("home-gold-chip")) {
      $("home-gold-chip").textContent = Number.isFinite(xauPrice) ? `XAU ${fmtCoinPrice(xauPrice)}` : "XAU --";
    }
    if ($("home-xau-val")) {
      $("home-xau-val").textContent = Number.isFinite(xauPrice) ? fmtCoinPrice(xauPrice) : "--";
    }
    if ($("home-btc-val")) {
      $("home-btc-val").textContent = Number.isFinite(btcPrice) ? fmtCoinPrice(btcPrice) : "--";
    }
    if ($("home-paper-bal")) {
      $("home-paper-bal").textContent = fmtUSD2.format(paperBalance);
    }
    const dot = $("home-live-dot");
    if (dot) {
      const open = isCrypto(activeMarket) || marketState[GOLD_SYMBOL]?.status === "open";
      dot.classList.toggle("open", open);
    }
  }

  function renderMarketHeader() {
    ensureMarketBuckets(activeMarket);
    const st = marketState[activeMarket];
    const hPill = $("header-market-pill");
    const hText = $("header-market-text");
    const badge = $("market-badge");
    if (hPill) hPill.classList.remove("open", "closed", "checking");
    if (badge) badge.classList.remove("open", "closed", "checking");

    if (isCrypto(activeMarket)) {
      if (hPill) hPill.classList.add("open");
      if (hText) hText.textContent = "24/7";
      if (badge) { badge.classList.add("open"); badge.textContent = "بازار ۲۴/۷ باز / Open"; }
    } else if (isGlobalGoldSpotClosed()) {
      if (hPill) hPill.classList.add("closed");
      if (hText) hText.textContent = "XAUT 24/7";
      if (badge) {
        badge.classList.add("checking");
        badge.textContent = "بازار جهانی طلا بسته، XAUT شبانه‌روزی";
      }
    } else if (st.status === "error") {
      if (hPill) hPill.classList.add("closed");
      if (hText) hText.textContent = "ERR";
      if (badge) { badge.classList.add("closed"); badge.textContent = "خطا در دریافت قیمت"; }
    } else {
      if (hPill) hPill.classList.add("open");
      if (hText) hText.textContent = "OPEN";
      if (badge) { badge.classList.add("open"); badge.textContent = "بازار باز · XAUT 24/7"; }
    }
    updateHomeSnapshot();
  }

  function renderPriceHero() {
    ensureMarketBuckets(activeMarket);
    const st = marketState[activeMarket];
    $("price-source-name").textContent = st.sourceLabel || (activeMarket === GOLD_SYMBOL ? (cryptoProvider === "binance_vision" ? "XAUT Binance Vision" : "XAUT Bybit") : cryptoProviderLabel);
    if (st.status === "error") {
      $("gold-loading").hidden = true;
      $("gold-price-wrap").hidden = true;
      $("gold-meta").hidden = true;
      $("gold-error-wrap").hidden = false;
      return;
    }
    if (!Number.isFinite(st.lastPrice)) {
      $("gold-loading").hidden = false;
      $("gold-price-wrap").hidden = true;
      $("gold-meta").hidden = true;
      $("gold-error-wrap").hidden = true;
      return;
    }
    $("gold-loading").hidden = true;
    $("gold-error-wrap").hidden = true;
    $("gold-price-wrap").hidden = false;
    $("gold-meta").hidden = false;
    $("gold-price").textContent = fmtCoinPrice(st.lastPrice);
    if (st.lastFetchedAt) $("gold-updated-time").textContent = formatDubaiTime(st.lastFetchedAt);
  }

  function renderSignalTab(sig) {
    $("signal-cond-pill").textContent = `${sig.conditionsMet} / 3`;
    $("signal-main-card").className = `signal-banner ${sig.action.toLowerCase()}`;
    $("signal-action-label").textContent = sig.action === "BUY" ? "خرید / BUY" : sig.action === "SELL" ? "فروش / SELL" : "صبر کن / WAIT";
    $("signal-reason-fa").textContent = sig.reasonFa;

    const trendLabelFa = (t) => (
      t === "up" ? "صعودی" : t === "up_weak" ? "صعودی ضعیف" : t === "down" ? "نزولی" : t === "down_weak" ? "نزولی ضعیف" : "خنثی"
    );
    const setCond = (id, sId, ok, txt) => {
      const el = $(id);
      el.classList.remove("met", "miss");
      el.classList.add(ok ? "met" : "miss");
      $(sId).textContent = `${ok ? "✓ " : "✗ "}${txt}`;
    };
    setCond("cond-market", "cond-market-state", sig.marketOpen, sig.marketOpen ? "باز / OK" : "بسته");
    const hasTrend = sig.trend15 === "up" || sig.trend15 === "down" || sig.trend15 === "up_weak" || sig.trend15 === "down_weak";
    setCond("cond-trend", "cond-trend-state", hasTrend, trendLabelFa(sig.trend15));
    setCond("cond-entry", "cond-entry-state", sig.action !== "WAIT", sig.action !== "WAIT" ? sig.action : "منتظر");

    const levelsGrid = $("signal-levels-grid");
    if (levelsGrid) levelsGrid.hidden = sig.action === "WAIT";
    const rtMainBtn = $("signal-real-trade-btn");
    if (rtMainBtn) {
      rtMainBtn.hidden = sig.action === "WAIT";
      rtMainBtn.dataset.symbol = sig.symbol || activeMarket;
      rtMainBtn.dataset.side = sig.action;
    }
    $("sig-entry").textContent = sig.entry !== null ? fmtCoinPrice(sig.entry) : "--";
    $("sig-sl").textContent = sig.sl !== null ? fmtCoinPrice(sig.sl) : "--";
    $("sig-tp1").textContent = sig.tp1 !== null ? fmtCoinPrice(sig.tp1) : "--";
    $("sig-tp2").textContent = sig.tp2 !== null ? fmtCoinPrice(sig.tp2) : "--";
    $("sig-rr").textContent = sig.rr;

    $("ind-15m-ema9").textContent = sig.ind15.ema9 !== null ? fmtCoinPrice(sig.ind15.ema9, false) : "در حال محاسبه";
    $("ind-15m-ema21").textContent = sig.ind15.ema21 !== null ? fmtCoinPrice(sig.ind15.ema21, false) : "در حال محاسبه";
    $("ind-tf-ema-lbl").textContent = `${settings.timeframe} Trend`;
    $("ind-tf-trend").textContent = sig.indTf.ema9 !== null ? trendLabelFa(sig.indTf.trend) : "در حال محاسبه";
    $("ind-tf-rsi").textContent = sig.indTf.rsi14 !== null ? sig.indTf.rsi14.toFixed(1) : "در حال محاسبه";

    const list = signalsByMarket[activeMarket] || [];
    const closed = list.filter((s) => s.result === "win" || s.result === "loss");
    const wins = closed.filter((s) => s.result === "win").length;
    $("signal-winrate-pill").textContent = closed.length > 0 ? `Win Rate: ${((wins / closed.length) * 100).toFixed(0)}% (${wins}/${closed.length})` : "Win Rate: --";

    const ul = $("signal-history-list");
    const empty = $("signal-history-empty");
    if (list.length === 0) { empty.hidden = false; ul.hidden = true; ul.textContent = ""; return; }
    empty.hidden = true;
    ul.hidden = false;
    ul.textContent = "";
    for (const s of list) {
      const li = document.createElement("li");
      li.className = "list-card";
      const top = document.createElement("div");
      top.className = "list-top";
      const side = document.createElement("span");
      side.className = `list-side ${s.side === "BUY" ? "green" : "red"}`;
      side.textContent = `${s.symbol} ${s.side} · ${s.timeframe}`;
      const st = document.createElement("span");
      st.className = `list-pnl ${s.result === "win" ? "green" : s.result === "loss" ? "red" : "gold"}`;
      st.textContent = s.status;
      top.append(side, st);
      const mid = document.createElement("div");
      mid.className = "list-mid mono-xs muted";
      mid.setAttribute("dir", "ltr");
      mid.textContent = `E:${fmtCoinPrice(s.entry, false)} SL:${fmtCoinPrice(s.sl, false)} TP1:${fmtCoinPrice(s.tp1, false)}`;
      const r = document.createElement("p");
      r.className = "list-reason";
      r.textContent = `${s.reasonFa} (${formatDubaiTime(new Date(s.at))})`;
      const rtBtn = document.createElement("button");
      rtBtn.type = "button";
      rtBtn.className = "btn btn-gold-outline card-real-trade-btn";
      rtBtn.textContent = "معامله واقعی";
      rtBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        openRealTradeModal(s.symbol, s.side);
      });
      li.append(top, mid, r, rtBtn);
      ul.appendChild(li);
    }
  }

  function renderAutopilotAndStats() {
    ensureMarketBuckets(activeMarket);
    const allTrades = getAllClosedTrades();
    const totalStats = computeStatsForList(allTrades);
    const mktTrades = journalsByMarket[activeMarket] || [];
    const mktStats = computeStatsForList(mktTrades);
    const apOn = Boolean(apEnabledByMarket[activeMarket]);
    const openTrade = openTradesByMarket[activeMarket] || null;
    const st = marketState[activeMarket];
    const dailyLimitDollars = Math.round(paperBalance * (settings.maxDailyLossPct / 100) * 100) / 100;

    $("autopilot-toggle").setAttribute("aria-checked", String(apOn));
    $("autopilot-toggle-label").textContent = apOn ? "ON" : "OFF";
    $("ap-risk-readout").textContent = `${settings.riskPct}%`;
    $("ap-daily-limit-readout").textContent = `-${fmtUSD2.format(dailyLimitDollars)}`;
    const tpnlEl = $("ap-today-pnl");
    tpnlEl.textContent = fmtSignedUSD(totalStats.todayPnl);
    tpnlEl.className = totalStats.todayPnl > 0 ? "green" : totalStats.todayPnl < 0 ? "red" : "";

    const box = $("ap-signal-box");
    const main = $("ap-signal-main");
    const sub = $("ap-signal-sub");
    const todayKey = fmtIsoDay.format(new Date());

    if (emergencyStopped) {
      box.className = "ap-status-box stopped";
      main.textContent = "توقف فوری فعال شد / Emergency Stop";
      sub.textContent = "اتوپایلوت خاموش شد.";
    } else if (dailyLossHaltedDay === todayKey || totalStats.todayPnl <= -dailyLimitDollars) {
      box.className = "ap-status-box stopped";
      main.textContent = "سقف ضرر روزانه پر شد / Daily Loss Limit Reached";
      sub.textContent = "اتوپایلوت برای محافظت از حساب متوقف شد.";
    } else if (activeMarket === GOLD_SYMBOL && isGlobalGoldSpotClosed()) {
      box.className = "ap-status-box closed";
      if (apOn) {
        main.textContent = "آماده، شروع با باز شدن بازار / Ready, starts at market open";
        sub.textContent = "بازار جهانی طلا تعطیل است؛ پس از بازگشایی به‌طور خودکار پایش می‌شود.";
      } else {
        main.textContent = "بازار جهانی طلا بسته است (XAUT شبانه‌روزی)";
        sub.textContent = "اتوپایلوت خاموش است.";
      }
    } else if (!apOn) {
      box.className = "ap-status-box wait";
      main.textContent = `اتوپایلوت ${activeMarket} خاموش است / Off`;
      sub.textContent = "برای پایش استراتژی مجازی روشن کنید.";
    } else if (openTrade) {
      box.className = `ap-status-box ${openTrade.side.toLowerCase()}`;
      main.textContent = `معامله ${openTrade.side} باز روی ${activeMarket}`;
      sub.textContent = "پایش خودکار حد سود و حد ضرر فعال است.";
    } else {
      box.className = "ap-status-box wait";
      main.textContent = "صبر کن / Wait";
      sub.textContent = "در انتظار سیگنال ۳/۳.";
    }

    if (openTrade) {
      $("ap-open-trade").hidden = false;
      const sb = $("open-trade-side");
      sb.className = `side-badge ${openTrade.side.toLowerCase()}`;
      sb.textContent = `${openTrade.symbol} ${openTrade.side}`;
      $("open-trade-entry").textContent = fmtCoinPrice(openTrade.entry, false);
      $("open-trade-sl").textContent = fmtCoinPrice(openTrade.sl, false);
      $("open-trade-tp1").textContent = fmtCoinPrice(openTrade.tp1, false);
      $("open-trade-tp2").textContent = fmtCoinPrice(openTrade.tp2, false);
      $("open-trade-meta").textContent = `Risk ${fmtUSD2.format(openTrade.riskAmount)} (${settings.riskPct}%) · ${openTrade.units.toFixed(4)} u`;
      const pnlEl = $("open-trade-pnl");
      if (Number.isFinite(st.lastPrice)) {
        const pnl = openTrade.side === "BUY" ? (st.lastPrice - openTrade.entry) * openTrade.units : (openTrade.entry - st.lastPrice) * openTrade.units;
        pnlEl.className = `live-pnl ${pnl >= 0 ? "green" : "red"}`;
        pnlEl.textContent = fmtSignedUSD(pnl);
      } else {
        pnlEl.textContent = "--";
      }
    } else {
      $("ap-open-trade").hidden = true;
    }

    $("paper-balance").textContent = fmtUSD2.format(paperBalance);
    $("ap-stat-lbl-trades").textContent = `Trades (${activeMarket})`;
    $("stat-total-trades").textContent = String(mktStats.total);
    $("stat-win-rate").textContent = mktStats.winRate !== null ? `${mktStats.winRate.toFixed(1)}%` : "--";
    $("stat-pf").textContent = mktStats.profitFactor === null ? "--" : !Number.isFinite(mktStats.profitFactor) ? "∞" : mktStats.profitFactor.toFixed(2);
    $("stat-all-trades").textContent = String(totalStats.total);

    // Journal tab (ALL vs active market)
    const scopeList = journalScope === "ALL" ? allTrades : mktTrades;
    const scopeStats = computeStatsForList(scopeList);
    $("scope-all-btn").classList.toggle("active", journalScope === "ALL");
    $("scope-market-btn").classList.toggle("active", journalScope === "MARKET");
    $("j-balance-readout").textContent = fmtUSD2.format(paperBalance);
    $("j-weekly-trades").textContent = String(scopeStats.weeklyTrades);
    const wpnl = $("j-weekly-pnl");
    wpnl.textContent = fmtSignedUSD(scopeStats.weeklyPnl);
    wpnl.className = scopeStats.weeklyPnl > 0 ? "green" : scopeStats.weeklyPnl < 0 ? "red" : "";
    $("j-stat-wr").textContent = scopeStats.winRate !== null ? `${scopeStats.winRate.toFixed(1)}%` : "--";
    $("j-stat-pf").textContent = scopeStats.profitFactor === null ? "--" : !Number.isFinite(scopeStats.profitFactor) ? "∞" : scopeStats.profitFactor.toFixed(2);
    $("j-stat-total").textContent = String(scopeStats.total);
    $("j-stat-dd").textContent = `${scopeStats.maxDDPct.toFixed(2)}%`;

    // Real mode lock (ALL 3 required: backend health OK + testnet order succeeded + 30 closed paper trades)
    const condBackend = Boolean(backendHealth && backendHealth.ok);
    const condTestnet = Boolean(backendHealth && backendHealth.testnetOrderPassed);
    const condPaper30 = totalStats.total >= REAL_MODE_REQUIRED_TRADES;
    const allUnlocked = condBackend && condTestnet && condPaper30 && Boolean(backendHealth?.realTradingEnabled);

    const setChk = (id, ok, extra) => {
      const row = $(id);
      if (!row) return;
      row.classList.toggle("ok", ok);
      const ic = row.querySelector(".chk-icon");
      if (ic) ic.textContent = ok ? "✅" : "❌";
      if (extra) {
        const tx = row.querySelector(".chk-text");
        if (tx) tx.textContent = extra;
      }
    };
    setChk("chk-backend", condBackend, condBackend ? "سرور امن Cloudflare Backend متصل و سالم است" : "سلامت سرور امن Cloudflare Backend (/health) — متصل نیست");
    setChk("chk-testnet", condTestnet, condTestnet ? "سفارش تستی Bybit Testnet با موفقیت انجام شده است" : "موفقیت حداقل ۱ سفارش تستی در Bybit Testnet — انجام نشده");
    setChk("chk-paper30", condPaper30, condPaper30 ? `۳۰ معامله بسته‌شده واقعی تکمیل شد (${totalStats.total}/30)` : `حداقل ۳۰ معامله بسته‌شده واقعی در حساب مجازی (${totalStats.total}/30)`);

    const pct = Math.min(100, (totalStats.total / REAL_MODE_REQUIRED_TRADES) * 100);
    $("real-progress-text").textContent = `${totalStats.total} / ${REAL_MODE_REQUIRED_TRADES}`;
    $("real-progress-fill").style.width = `${pct}%`;

    const lockCard = $("real-mode-card");
    const realApBox = $("real-autopilot-box");
    const lockIcon = $("real-lock-icon");
    const missing = [];
    if (!condBackend) missing.push("اتصال Backend");
    if (!condTestnet) missing.push("سفارش تستی Bybit Testnet");
    if (!condPaper30) missing.push(`${REAL_MODE_REQUIRED_TRADES - totalStats.total} معامله Paper`);
    if (condBackend && condTestnet && condPaper30 && !backendHealth?.realTradingEnabled) {
      missing.push("فعال‌سازی ALLOW_REAL_TRADING روی Cloudflare");
    }

    if (allUnlocked) {
      lockCard.classList.add("unlocked");
      if (lockIcon) lockIcon.textContent = "🟢";
      $("real-mode-title").textContent = "حالت واقعی آماده است (Bybit via Backend)";
      $("real-mode-reason").textContent = "هر ۳ شرط امنیتی تأیید شد. تمام سفارش‌ها فقط از طریق سرور امن ارسال می‌شوند.";
      if (realApBox) realApBox.hidden = false;
      if ($("real-ap-toggle")) $("real-ap-toggle").setAttribute("aria-checked", String(realApEnabled));
      if ($("real-ap-toggle-label")) $("real-ap-toggle-label").textContent = realApEnabled ? "ON" : "OFF";
    } else {
      realApEnabled = false;
      lockCard.classList.remove("unlocked");
      if (lockIcon) lockIcon.textContent = "🔒";
      $("real-mode-title").textContent = "حالت واقعی قفل است / Real Mode Locked";
      $("real-mode-reason").textContent = `شرایط باقی‌مانده: ${missing.join(" • ")}. باز شدن با داده جعلی ممکن نیست.`;
      if (realApBox) realApBox.hidden = true;
    }

    $("journal-count").textContent = `(${scopeList.length})`;
    const jList = $("journal-list");
    const jEmpty = $("journal-empty");
    if (scopeList.length === 0) { jEmpty.hidden = false; jList.hidden = true; jList.textContent = ""; }
    else {
      jEmpty.hidden = true;
      jList.hidden = false;
      jList.textContent = "";
      for (const t of scopeList) {
        const li = document.createElement("li");
        li.className = "list-card";
        const top = document.createElement("div");
        top.className = "list-top";
        const side = document.createElement("span");
        side.className = `list-side ${t.side === "BUY" ? "green" : "red"}`;
        side.textContent = `${t.symbol} ${t.side} · ${t.reason}`;
        const pnl = document.createElement("span");
        pnl.className = `list-pnl ${t.pnl >= 0 ? "green" : "red"}`;
        pnl.textContent = fmtSignedUSD(t.pnl);
        top.append(side, pnl);
        const mid = document.createElement("div");
        mid.className = "list-mid mono-xs muted";
        mid.setAttribute("dir", "ltr");
        mid.textContent = `${fmtCoinPrice(t.entry, false)} → ${fmtCoinPrice(t.exit, false)} | SL:${fmtCoinPrice(t.sl, false)}`;
        const reason = document.createElement("p");
        reason.className = "list-reason";
        reason.textContent = `${t.entryReason || ""} · ${formatDubaiTime(new Date(t.closedAt))}`;
        li.append(top, mid, reason);
        jList.appendChild(li);
      }
    }

    renderBalanceCurve("ap-balance-canvas", totalStats.curve);
    renderBalanceCurve("journal-balance-canvas", scopeStats.curve);
  }

  // ==================== TOP 50 LIST, TREND CACHE & SCANNER ====================
  function isTrendFresh(entry) {
    return entry && Number.isFinite(entry.fetchedAt) && Date.now() - entry.fetchedAt < TREND_CACHE_TTL_MS;
  }

  function renderTop50List() {
    const ul = $("top50-list");
    const loading = $("top50-loading");
    if (!ul || top50Coins.length === 0) return;

    loading.hidden = true;
    ul.hidden = false;

    const q = top50Search.trim().toLowerCase();
    const filtered = top50Coins.filter((c) => {
      if (!q) return true;
      const info = coinNameInfo(c.symbol);
      return (
        c.symbol.toLowerCase().includes(q) ||
        info.en.toLowerCase().includes(q) ||
        info.fa.includes(q)
      );
    });

    const favSet = new Set(favorites);
    const sorted = [...filtered].sort((a, b) => {
      const af = favSet.has(a.symbol) ? 1 : 0;
      const bf = favSet.has(b.symbol) ? 1 : 0;
      if (af !== bf) return bf - af; // Favorites ALWAYS on top

      if (top50Sort === "confidence") {
        const ta = isTrendFresh(trendCache[a.symbol]) ? trendCache[a.symbol] : null;
        const tb = isTrendFresh(trendCache[b.symbol]) ? trendCache[b.symbol] : null;
        const ca = ta ? ta.confidence : -1;
        const cb = tb ? tb.confidence : -1;
        if (ca !== cb) return cb - ca;
        const sa = ta ? ta.spreadPct : -1;
        const sb = tb ? tb.spreadPct : -1;
        if (sa !== sb) return sb - sa;
      }
      return a.rank - b.rank;
    });

    if ($("top50-title-text")) {
      $("top50-title-text").textContent = `۵۰ رمز ارز برتر (${top50Coins.length})`;
    }
    $("top50-source").textContent = top50Source;
    if (top50LastUpdated) $("top50-updated").textContent = formatDubaiTime(top50LastUpdated);
    const errEl = $("top50-error");
    if (errEl) {
      if (top50Coins.length > 0 && top50Coins.length < 50) {
        errEl.textContent = `فقط ${top50Coins.length} جفت‌ارز USDT واجد شرایط از ${top50Source} دریافت شد (بدون داده جعلی).`;
        errEl.hidden = false;
      } else {
        errEl.hidden = true;
      }
    }

    ul.textContent = "";
    for (const c of sorted) {
      const info = coinNameInfo(c.symbol);
      const isFav = favSet.has(c.symbol);
      const li = document.createElement("li");
      li.className = "coin-row";
      li.dataset.symbol = c.symbol;

      const top = document.createElement("div");
      top.className = "coin-top";

      const left = document.createElement("div");
      left.className = "coin-left";
      const rank = document.createElement("span");
      rank.className = "coin-rank";
      rank.textContent = String(c.rank);

      const star = document.createElement("button");
      star.type = "button";
      star.className = `star-btn${isFav ? " fav" : ""}`;
      star.textContent = isFav ? "★" : "☆";
      star.setAttribute("aria-label", isFav ? "Remove favorite" : "Add favorite");
      star.addEventListener("click", (e) => {
        e.stopPropagation();
        if (favorites.includes(c.symbol)) favorites = favorites.filter((s) => s !== c.symbol);
        else favorites.push(c.symbol);
        saveJSON(KEYS.FAVS, favorites);
        renderTop50List();
      });

      const names = document.createElement("div");
      names.className = "coin-names";
      const sym = document.createElement("span");
      sym.className = "coin-sym";
      sym.textContent = c.symbol;
      const fa = document.createElement("span");
      fa.className = "coin-name-fa";
      fa.textContent = `${info.fa} · ${info.en}`;
      names.append(sym, fa);
      left.append(rank, star, names);

      const right = document.createElement("div");
      right.className = "coin-right";
      const pr = document.createElement("span");
      pr.className = "coin-price";
      pr.textContent = fmtCoinPrice(c.price);
      const sub = document.createElement("div");
      sub.className = "coin-sub-metrics";
      const chg = document.createElement("span");
      chg.className = c.changePct >= 0 ? "green" : "red";
      chg.textContent = `${c.changePct >= 0 ? "+" : ""}${c.changePct.toFixed(2)}%`;
      const vol = document.createElement("span");
      vol.className = "coin-vol";
      vol.textContent = fmtCompactVol(c.turnover);
      sub.append(chg, vol);
      right.append(pr, sub);
      top.append(left, right);

      // Second line: Trend • Confidence N/3 • RSI XX + 3-segment bar
      const tLine = document.createElement("div");
      tLine.className = "coin-trend-line";
      const cached = trendCache[c.symbol];
      const tMain = document.createElement("div");
      tMain.className = "coin-trend-main";
      const tDot = document.createElement("span");
      const tText = document.createElement("span");
      const bars = document.createElement("div");
      bars.className = "conf-bars";

      if (cached && Number.isFinite(cached.confidence)) {
        const cls = cached.trend === "up" ? "up" : cached.trend === "down" ? "down" : "neutral";
        const faTrend = cached.trend === "up" ? "روند صعودی" : cached.trend === "down" ? "روند نزولی" : "روند خنثی";
        const enTrend = cached.trend === "up" ? "Bullish" : cached.trend === "down" ? "Bearish" : "Neutral";
        const label = settings.lang === "en" ? enTrend : faTrend;
        tDot.className = `trend-dot ${cls}`;
        tText.className = `coin-trend-text ${cls}`;
        tText.textContent = `${label} • اعتماد ${cached.confidence}/3 • RSI ${Math.round(cached.rsi14)}`;
        for (let i = 0; i < 3; i += 1) {
          const b = document.createElement("span");
          b.className = `conf-bar${i < cached.confidence ? ` on-${cls}` : ""}`;
          bars.appendChild(b);
        }
      } else {
        tDot.className = "trend-dot neutral";
        tText.className = "coin-trend-text neutral";
        tText.textContent = "در حال محاسبه / Calculating…";
        for (let i = 0; i < 3; i += 1) {
          const b = document.createElement("span");
          b.className = "conf-bar";
          bars.appendChild(b);
        }
      }
      tMain.append(tDot, tText);
      tLine.append(tMain, bars);

      li.append(top, tLine);
      if (cached && cached.noteFa) {
        const noteEl = document.createElement("p");
        noteEl.className = "coin-trend-note";
        noteEl.textContent = `دلیل: ${cached.noteFa}`;
        li.appendChild(noteEl);
      }
      li.addEventListener("click", () => {
        selectMarket(c.symbol);
        switchTab("market");
      });
      ul.appendChild(li);
    }
  }

  async function loadTop50TrendsInBackground() {
    if (trendBatchRunning || top50Coins.length === 0) return;
    trendBatchRunning = true;
    const gen = ++trendBatchGen;
    const stale = top50Coins.filter((c) => !isTrendFresh(trendCache[c.symbol]));
    const batchSize = 4;

    for (let i = 0; i < stale.length; i += batchSize) {
      if (gen !== trendBatchGen) break;
      const batch = stale.slice(i, i + batchSize);
      await Promise.allSettled(
        batch.map(async (c) => {
          try {
            const { candles } = await fetchCryptoKlines(c.symbol, "15m", 45);
            const tc = computeTrendConfidenceFromCandles(candles, c.changePct);
            if (tc) {
              trendCache[c.symbol] = tc;
              // Reuse fetched real 15m candles
              ensureMarketBuckets(c.symbol);
              candlesByMarket[c.symbol]["15m"] = candles.slice(-MAX_CANDLES_PER_TF);
            }
          } catch {
            // Skip coin cleanly; never invent fake trend data
          }
        })
      );
      saveJSON(KEYS.TREND_CACHE, trendCache);
      if (activeTab === "top50") renderTop50List();
      await new Promise((r) => setTimeout(r, 40)); // Yield to keep UI responsive
    }
    trendBatchRunning = false;
  }

  async function refreshTop50() {
    const errEl = $("top50-error");
    try {
      const { coins, source } = await fetchTop50Tickers();
      top50Coins = coins;
      top50Source = source;
      top50LastUpdated = new Date();
      errEl.hidden = true;
      renderTop50List();
      updateHomeSnapshot();
      loadTop50TrendsInBackground();
    } catch {
      $("top50-loading").hidden = true;
      errEl.textContent = "خطا در دریافت لیست ۵۰ ارز / Failed to fetch Top 50 tickers";
      errEl.hidden = false;
    }
  }

  async function runTop50Scanner() {
    if (scannerRunning) return;
    scannerRunning = true;
    const box = $("scanner-box");
    const status = $("scanner-status");
    const listEl = $("scanner-results-list");
    const btn = $("scan-top50-btn");
    box.hidden = false;
    listEl.hidden = true;
    listEl.textContent = "";
    btn.disabled = true;

    if (top50Coins.length === 0) {
      status.textContent = "در حال دریافت لیست ۵۰ ارز… / Fetching Top 50…";
      await refreshTop50();
    }

    const candidates = top50Coins.filter((c) => !isExcludedToken(c.symbol, c.price, c.changePct));
    const total = candidates.length;
    const hits = [];
    const batchSize = 5;

    status.textContent = `در حال اسکن ${total} ارز... (0/${total})`;
    for (let i = 0; i < total; i += batchSize) {
      const batch = candidates.slice(i, i + batchSize);
      await Promise.allSettled(
        batch.map(async (c) => {
          try {
            let tc = isTrendFresh(trendCache[c.symbol]) ? trendCache[c.symbol] : null;
            if (!tc) {
              const { candles } = await fetchCryptoKlines(c.symbol, "15m", 45);
              tc = computeTrendConfidenceFromCandles(candles, c.changePct);
              if (tc) {
                trendCache[c.symbol] = tc;
                ensureMarketBuckets(c.symbol);
                candlesByMarket[c.symbol]["15m"] = candles.slice(-MAX_CANDLES_PER_TF);
              }
            }
            if (!tc || tc.confidence !== 3 || tc.spreadPct < MIN_EMA_SPREAD_PCT) return;
            const rsiBuy = tc.signal === "BUY" && tc.rsi14 >= 52 && tc.rsi14 <= 68;
            const rsiSell = tc.signal === "SELL" && tc.rsi14 >= 32 && tc.rsi14 <= 48;
            if (rsiBuy || rsiSell) {
              const score = tc.spreadPct * (1 + Math.log10(Math.max(1, c.turnover / MIN_SCAN_SCORE_BASE_USD)));
              hits.push({ coin: c, tc, score });
            }
          } catch {
            // Keep scanning remaining coins honestly
          }
        })
      );
      const done = Math.min(i + batchSize, total);
      status.textContent = `در حال اسکن ${total} ارز... (${done}/${total})`;
      if (activeTab === "top50") renderTop50List();
      await new Promise((r) => setTimeout(r, 30));
    }

    top50LastUpdated = new Date();
    saveJSON(KEYS.TREND_CACHE, trendCache);
    hits.sort((a, b) => b.score - a.score);
    const totalMatched = hits.length;
    const topHits = hits.slice(0, MAX_SCAN_SIGNALS);

    if (topHits.length === 0) {
      status.textContent = `الان سیگنالی نیست / No signal now (${total} ارز اسکن شد · فاصله EMA ≥ 0.15% · RSI 52-68 / 32-48)`;
      listEl.hidden = true;
    } else {
      status.textContent = totalMatched > MAX_SCAN_SIGNALS
        ? `قوی‌ترین ${MAX_SCAN_SIGNALS} سیگنال از ${totalMatched} ارز فیلترشده (${total} ارز اسکن شد):`
        : `${topHits.length} سیگنال قوی (3/3) یافت شد (${total} ارز اسکن شد):`;
      listEl.hidden = false;
      listEl.textContent = "";
      let foundNew = false;
      for (const { coin, tc } of topHits) {
        const key = `${coin.symbol}:${tc.signal}`;
        if (!seenScannerSignals.has(key)) {
          seenScannerSignals.add(key);
          foundNew = true;
        }
        const li = document.createElement("li");
        li.className = "list-card";
        li.style.cursor = "pointer";
        const top = document.createElement("div");
        top.className = "list-top";
        const sym = document.createElement("span");
        sym.className = `list-side ${tc.signal === "BUY" ? "green" : "red"}`;
        sym.textContent = `${coin.symbol} · ${tc.signal === "BUY" ? "خرید BUY" : "فروش SELL"} 3/3`;
        const pr = document.createElement("span");
        pr.className = "mono-xs";
        pr.textContent = fmtCoinPrice(coin.price);
        top.append(sym, pr);
        const desc = document.createElement("p");
        desc.className = "list-reason";
        desc.textContent = `15m ${tc.trend === "up" ? "روند صعودی" : "روند نزولی"} • RSI ${tc.rsi14.toFixed(1)} • EMA spread ${tc.spreadPct.toFixed(2)}% • حجم \u200E${fmtCompactVol(coin.turnover)}\u200E`;
        const rtBtn = document.createElement("button");
        rtBtn.type = "button";
        rtBtn.className = "btn btn-gold-outline card-real-trade-btn";
        rtBtn.textContent = "معامله واقعی";
        rtBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          openRealTradeModal(coin.symbol, tc.signal);
        });
        li.append(top, desc, rtBtn);
        li.addEventListener("click", () => { selectMarket(coin.symbol); switchTab("market"); });
        listEl.appendChild(li);
      }
      if (foundNew) {
        playBeeps(5);
        showGlobalBanner("gold", `اسکن ۵۰ ارز: ${topHits.length} سیگنال قوی 3/3 یافت شد`, topHits.slice(0, 3).map((h) => `${h.coin.symbol} ${h.tc.signal}`).join(" · "));
        logAlertEvent("signal", `اسکن ۵۰ ارز: ${topHits.length} سیگنال`, topHits.map((h) => `${h.coin.symbol} ${h.tc.signal}`).join(", "));
      }
    }

    renderTop50List();
    btn.disabled = false;
    scannerRunning = false;
  }

  // ==================== ACTIVE MARKET POLLING (5s) ====================
  function recordTickForGold(price, fetchedAt) {
    const ms = fetchedAt.getTime();
    for (const [tf, spec] of Object.entries(TIMEFRAMES)) {
      const arr = candlesByMarket[GOLD_SYMBOL][tf];
      const bucket = Math.floor(ms / spec.ms) * spec.ms;
      const last = arr[arr.length - 1];
      if (!last || last.t !== bucket) {
        arr.push({ t: bucket, o: price, h: price, l: price, c: price });
        if (arr.length > MAX_CANDLES_PER_TF) candlesByMarket[GOLD_SYMBOL][tf] = arr.slice(-MAX_CANDLES_PER_TF);
      } else {
        last.h = Math.max(last.h, price);
        last.l = Math.min(last.l, price);
        last.c = price;
      }
    }
    saveJSON(KEYS.CANDLES_GOLD, candlesByMarket[GOLD_SYMBOL]);
  }

  function updateLiveCryptoCandle(symbol, price, fetchedAt) {
    const ms = fetchedAt.getTime();
    for (const tf of ["15m", settings.timeframe]) {
      const arr = candlesByMarket[symbol][tf];
      if (!Array.isArray(arr) || arr.length === 0) continue;
      const dur = TIMEFRAMES[tf].ms;
      const bucket = Math.floor(ms / dur) * dur;
      const last = arr[arr.length - 1];
      if (last.t === bucket) {
        last.h = Math.max(last.h, price);
        last.l = Math.min(last.l, price);
        last.c = price;
      } else if (bucket > last.t) {
        arr.push({ t: bucket, o: price, h: price, l: price, c: price });
        if (arr.length > MAX_CANDLES_PER_TF) candlesByMarket[symbol][tf] = arr.slice(-MAX_CANDLES_PER_TF);
      }
    }
  }

  function flashPrice(dir) {
    const el = $("gold-price");
    el.classList.remove("flash-up", "flash-down");
    if (priceFlashTimer) clearTimeout(priceFlashTimer);
    if (dir === "up" || dir === "down") {
      el.classList.add(dir === "up" ? "flash-up" : "flash-down");
      priceFlashTimer = setTimeout(() => el.classList.remove("flash-up", "flash-down"), 800);
    }
  }

  function processPriceTick(symbol, price, sourceLabel, fetchedAt, change24hPct = null) {
    ensureMarketBuckets(symbol);
    const st = marketState[symbol];
    const prev = st.prevPrice;
    st.sourceLabel = sourceLabel;
    st.lastFetchedAt = fetchedAt;
    if (Number.isFinite(change24hPct)) st.change24hPct = change24hPct;

    if (isCrypto(symbol)) {
      st.status = "open"; // Crypto ALWAYS open 24/7
      st.unchanged = 0;
      updateLiveCryptoCandle(symbol, price, fetchedAt);
    } else {
      updateLiveCryptoCandle(symbol, price, fetchedAt);
      saveJSON(KEYS.CANDLES_GOLD, candlesByMarket[GOLD_SYMBOL]);
      if (prev === null) { st.unchanged = 1; st.status = "checking"; }
      else if (price === prev) { st.unchanged += 1; st.status = st.unchanged >= MARKET_CLOSED_UNCHANGED_FETCHES ? "closed" : "checking"; }
      else { st.unchanged = 0; st.status = "open"; }
    }

    if (symbol === activeMarket) {
      const deltaEl = $("gold-change");
      deltaEl.className = "price-delta";
      const diff = prev !== null ? price - prev : 0;
      if (diff > 0) flashPrice("up");
      else if (diff < 0) flashPrice("down");

      if (Number.isFinite(st.change24hPct)) {
        const c24 = st.change24hPct;
        deltaEl.setAttribute("dir", "ltr");
        if (c24 > 0) {
          deltaEl.classList.add("up");
          deltaEl.textContent = `24h ▲ +${c24.toFixed(2)}%`;
        } else if (c24 < 0) {
          deltaEl.classList.add("down");
          deltaEl.textContent = `24h ▼ ${c24.toFixed(2)}%`;
        } else {
          deltaEl.classList.add("neutral");
          deltaEl.textContent = "24h 0.00%";
        }
      } else if (prev !== null && diff !== 0) {
        const pct = prev !== 0 ? (diff / prev) * 100 : 0;
        deltaEl.setAttribute("dir", "ltr");
        deltaEl.classList.add(diff > 0 ? "up" : "down");
        deltaEl.textContent = `${diff > 0 ? "▲ +" : "▼ -"}${fmtCoinPrice(Math.abs(diff))} (${pct >= 0 ? "+" : ""}${pct.toFixed(2)}%)`;
      } else {
        deltaEl.classList.add("neutral");
        deltaEl.setAttribute("dir", "rtl");
        deltaEl.textContent = "در حال دریافت تغییر ۲۴ ساعته…";
      }
    }

    st.prevPrice = price;
    st.lastPrice = price;

    // Auto-close open trade for this market on TP1/SL
    const trade = openTradesByMarket[symbol];
    if (trade) {
      if (trade.side === "BUY") {
        if (price >= trade.tp1) closePaperTrade(symbol, price, "TP1", fetchedAt);
        else if (price <= trade.sl) closePaperTrade(symbol, price, "SL", fetchedAt);
      } else {
        if (price <= trade.tp1) closePaperTrade(symbol, price, "TP1", fetchedAt);
        else if (price >= trade.sl) closePaperTrade(symbol, price, "SL", fetchedAt);
      }
    }

    checkPriceAlert(symbol, price, fetchedAt);

    const sig = evaluateSignal(symbol, price);
    recordSignalAndUpdate(symbol, sig, price, fetchedAt);

    if (
      apEnabledByMarket[symbol] &&
      !emergencyStopped &&
      !openTradesByMarket[symbol] &&
      (isCrypto(symbol) || st.status === "open") &&
      sig.action !== "WAIT" &&
      sig.candleKey !== lastSigKeyByMarket[symbol]
    ) {
      openPaperTradeFromSignal(symbol, sig, fetchedAt);
    }

    // Real Autopilot (ONLY via Cloudflare Worker backend, Bybit, SL mandatory, risk 0.5%, max 1 open)
    if (
      realApEnabled &&
      !emergencyStopped &&
      backendHealth?.ok &&
      backendHealth?.realTradingEnabled &&
      backendHealth?.testnetOrderPassed &&
      getAllClosedTrades().length >= REAL_MODE_REQUIRED_TRADES &&
      isCrypto(symbol) &&
      sig.action !== "WAIT" &&
      sig.candleKey !== lastSigKeyByMarket[`REAL:${symbol}`]
    ) {
      executeRealOrderViaBackend(symbol, sig);
    }

    if (symbol === activeMarket) {
      renderMarketHeader();
      renderPriceHero();
      renderSignalTab(sig);
      renderMainChart();
      renderAutopilotAndStats();
    }
  }

  function formatSourceLabelFor(symbol, rawSource) {
    if (symbol === GOLD_SYMBOL) {
      const clean = String(rawSource || "Bybit Public").replace(" Public", "");
      return `XAUT ${clean}`;
    }
    return rawSource || cryptoProviderLabel;
  }

  async function pollActiveMarket() {
    if (isFetchingPrice) return;
    isFetchingPrice = true;
    const sym = activeMarket;
    const apiSym = apiSymbolFor(sym);
    try {
      const { price, change24hPct, source } = await fetchCryptoTickerPrice(apiSym);
      processPriceTick(sym, price, formatSourceLabelFor(sym, source), new Date(), change24hPct);
    } catch {
      ensureMarketBuckets(sym);
      marketState[sym].prevPrice = null;
      marketState[sym].lastPrice = null;
      marketState[sym].status = "error";
      if (sym === activeMarket) {
        renderMarketHeader();
        renderPriceHero();
        renderSignalTab(evaluateSignal(sym, NaN));
      }
    } finally {
      isFetchingPrice = false;
    }
  }

  async function loadMarketHistory(symbol) {
    ensureMarketBuckets(symbol);
    const apiSym = apiSymbolFor(symbol);
    try {
      const [tfRes, m15Res] = await Promise.all([
        fetchCryptoKlines(apiSym, settings.timeframe, 100),
        settings.timeframe === "15m" ? null : fetchCryptoKlines(apiSym, "15m", 60),
      ]);
      candlesByMarket[symbol][settings.timeframe] = tfRes.candles.slice(-MAX_CANDLES_PER_TF);
      if (m15Res) candlesByMarket[symbol]["15m"] = m15Res.candles.slice(-MAX_CANDLES_PER_TF);
      if (symbol === GOLD_SYMBOL) { saveJSON(KEYS.CANDLES_GOLD, candlesByMarket[GOLD_SYMBOL]); renderHomeMiniChart(); }
      const tc = computeTrendConfidenceFromCandles(candlesByMarket[symbol]["15m"], marketState[symbol]?.change24hPct ?? null);
      if (tc && isCrypto(symbol)) { trendCache[symbol] = tc; saveJSON(KEYS.TREND_CACHE, trendCache); }
      const srcLabel = formatSourceLabelFor(symbol, tfRes.source);
      marketState[symbol].sourceLabel = srcLabel;
      const last = tfRes.candles[tfRes.candles.length - 1];
      if (last && symbol === activeMarket) {
        processPriceTick(symbol, last.c, srcLabel, new Date());
      } else if (symbol === activeMarket) {
        renderMainChart();
      }
    } catch {
      // pollActiveMarket handles error UI cleanly
    }
  }

  function selectMarket(symbol) {
    activeMarket = symbol;
    ensureMarketBuckets(symbol);
    saveJSON(KEYS.ACTIVE_MARKET, symbol);
    renderMarketSelector();
    renderMarketHeader();
    renderPriceHero();
    renderSignalTab(evaluateSignal(symbol, marketState[symbol].lastPrice ?? NaN));
    renderMainChart();
    renderAutopilotAndStats();
    loadMarketHistory(symbol);
    pollActiveMarket();
  }

  // Alerts, Risk Calc, Language, CSV Export
  function renderAlertUI() {
    const pill = $("alert-status-pill");
    const form = $("alert-form");
    const panel = $("active-alert-panel");
    pill.className = "alert-status-pill";
    if (!currentAlert) { pill.classList.add("off"); pill.textContent = "Off"; form.hidden = false; panel.hidden = true; return; }
    form.hidden = true; panel.hidden = false;
    const sym = currentAlert.symbol || GOLD_SYMBOL;
    $("active-alert-condition").textContent = `${sym} · ${currentAlert.direction === "above" ? "بالاتر از / Above" : "پایین‌تر از / Below"} ${fmtCoinPrice(currentAlert.target)}`;
    if (currentAlert.triggered) {
      pill.classList.add(currentAlert.direction === "above" ? "triggered-above" : "triggered-below");
      pill.textContent = "Triggered";
      $("active-alert-sub").textContent = `فعال شد در ${fmtCoinPrice(currentAlert.triggeredPrice || 0)} · ${formatDubaiTime(new Date(currentAlert.triggeredAt || Date.now()))}`;
    } else {
      pill.classList.add("active");
      pill.textContent = "Active";
      $("active-alert-sub").textContent = "در حال پایش هر ۵ ثانیه · Checking every 5s";
    }
  }

  function renderAlertHistory() {
    const ul = $("alert-history-list");
    const empty = $("alert-history-empty");
    if (alertHistory.length === 0) { empty.hidden = false; ul.hidden = true; ul.textContent = ""; return; }
    empty.hidden = true; ul.hidden = false; ul.textContent = "";
    for (const a of alertHistory) {
      const li = document.createElement("li");
      li.className = "list-card";
      const top = document.createElement("div");
      top.className = "list-top";
      const t = document.createElement("span"); t.className = "list-side gold"; t.textContent = a.title;
      const tm = document.createElement("span"); tm.className = "mono-xs muted"; tm.setAttribute("dir", "ltr"); tm.textContent = formatDubaiTime(new Date(a.at));
      top.append(t, tm);
      if (a.detail) {
        const d = document.createElement("p"); d.className = "list-reason mono-xs"; d.setAttribute("dir", "ltr"); d.textContent = a.detail;
        li.append(top, d);
      } else li.append(top);
      ul.appendChild(li);
    }
  }

  function updateRiskCalcUI() {
    const bal = parseFloat($("calc-balance").value);
    const risk = parseFloat($("calc-risk").value);
    const entry = parseFloat($("calc-entry").value);
    const sl = parseFloat($("calc-sl").value);
    const err = $("calc-error");
    if (!$("calc-entry").value.trim() || !$("calc-sl").value.trim()) {
      err.hidden = true; $("calc-lot").textContent = "--"; $("calc-oz").textContent = "--"; $("calc-max-loss").textContent = "--"; $("calc-tps").textContent = "--"; return;
    }
    const res = calculatePositionSize(bal, risk, entry, sl);
    if (res.error) { err.textContent = res.error; err.hidden = false; return; }
    err.hidden = true;
    $("calc-lot").textContent = `${res.lots.toFixed(4)} lot`;
    $("calc-oz").textContent = `${res.ounces.toFixed(4)}`;
    $("calc-max-loss").textContent = `-${fmtUSD2.format(res.maxLoss)}`;
    $("calc-tps").textContent = `${fmtCoinPrice(res.tp1, false)} / ${fmtCoinPrice(res.tp2, false)}`;
  }

  function applyLanguage() {
    document.documentElement.setAttribute("data-lang", settings.lang);
    document.documentElement.setAttribute("lang", settings.lang === "en" ? "en" : "fa");
    document.documentElement.setAttribute("dir", settings.lang === "en" ? "ltr" : "rtl");
    if (activeTab === "top50") renderTop50List();
  }

  // ==================== SECURE CLOUDFLARE BACKEND (URL ONLY — ZERO KEYS) ====================
  function isValidBackendUrl(raw) {
    const s = String(raw || "").trim();
    if (!s || /\s/.test(s)) return false;
    try {
      const u = new URL(s);
      if (u.protocol === "https:") return Boolean(u.hostname && u.hostname.includes("."));
      if (u.protocol === "http:" && (u.hostname === "localhost" || u.hostname === "127.0.0.1")) return true;
      return false;
    } catch {
      return false;
    }
  }

  function getHerangToken() {
    try { return (localStorage.getItem(HERANG_TOKEN_KEY) || "").trim(); } catch { return ""; }
  }

  function setHerangToken(val) {
    try {
      const clean = String(val || "").trim();
      if (!clean) localStorage.removeItem(HERANG_TOKEN_KEY);
      else localStorage.setItem(HERANG_TOKEN_KEY, clean);
    } catch {}
  }

  function activeBackendBase() {
    return (backendUrl || REAL_BYBIT_BACKEND).replace(/\/+$/, "");
  }

  async function backendFetch(url, options = {}, timeoutMs = 9500) {
    const token = getHerangToken();
    const headers = { ...(options.headers || {}) };
    if (token) headers["x-herang-token"] = token;
    if (options.body && !headers["Content-Type"]) headers["Content-Type"] = "application/json";
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetch(url, { ...options, headers, cache: "no-store", signal: ctrl.signal });
      let data = null;
      try { data = await res.json(); } catch {}
      return { ok: res.ok, status: res.status, data };
    } finally {
      clearTimeout(timer);
    }
  }

  function renderHerangTokenUI(feedback = "", isErr = false) {
    const hasToken = Boolean(getHerangToken());
    const pill = $("herang-token-pill");
    if (pill) {
      pill.textContent = hasToken ? "ذخیره شده" : "تنظیم نشده";
      pill.className = `ex-status-pill ${hasToken ? "real" : "off"}`;
    }
    const status = $("herang-token-status");
    if (status && feedback) {
      status.textContent = feedback;
      status.style.color = isErr ? "var(--red-soft)" : "var(--green-soft)";
      status.hidden = false;
    }
  }

  function parseBybitBalancePayload(data) {
    if (!data || typeof data !== "object") return { totalEquity: null, totalPerpUPL: null };
    const acct = data?.result?.list?.[0] || data?.data?.list?.[0] || data?.list?.[0] || data?.account || data;
    const eqRaw = acct?.totalEquity ?? data?.totalEquity ?? data?.equityUsd ?? data?.equity;
    const uplRaw = acct?.totalPerpUPL ?? data?.totalPerpUPL ?? data?.totalPerpUpl ?? acct?.unrealisedPnl;
    const eqNum = eqRaw !== undefined && eqRaw !== null && eqRaw !== "" ? Number(eqRaw) : NaN;
    const uplNum = uplRaw !== undefined && uplRaw !== null && uplRaw !== "" ? Number(uplRaw) : NaN;
    return {
      totalEquity: Number.isFinite(eqNum) ? eqNum : null,
      totalPerpUPL: Number.isFinite(uplNum) ? uplNum : null,
    };
  }

  function parseBybitPositionsPayload(data) {
    const list =
      (Array.isArray(data?.result?.list) && data.result.list) ||
      (Array.isArray(data?.positions) && data.positions) ||
      (Array.isArray(data?.data?.list) && data.data.list) ||
      (Array.isArray(data?.list) && data.list) ||
      (Array.isArray(data?.data) && data.data) ||
      [];
    return list
      .filter((p) => p && Number(p.size || 0) > 0)
      .map((p) => ({
        symbol: String(p.symbol || "--"),
        side: String(p.side || "--"),
        size: String(p.size ?? "--"),
        unrealisedPnl: Number(p.unrealisedPnl ?? p.unrealizedPnl ?? 0),
      }));
  }

  function fmtSignedNum(val, decimals = 2) {
    if (!Number.isFinite(val)) return "--";
    const sign = val > 0 ? "+" : val < 0 ? "-" : "";
    return `${sign}$${Math.abs(val).toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}`;
  }

  async function refreshRealAccountCard() {
    if (realAcctBusy) return;
    const pill = $("real-acct-pill");
    const errEl = $("real-acct-error");
    const eqEl = $("real-acct-equity");
    const uplEl = $("real-acct-upl");
    const posList = $("real-acct-positions");
    const posEmpty = $("real-acct-pos-empty");
    const posCount = $("real-acct-pos-count");
    const updatedEl = $("real-acct-updated");
    if (!eqEl || !uplEl) return;

    const token = getHerangToken();
    if (!token) {
      if (pill) { pill.textContent = "نیاز به رمز"; pill.className = "ex-status-pill off"; }
      if (errEl) {
        errEl.textContent = "ابتدا رمز هرنگ APP_TOKEN را در تب پروفایل وارد و ذخیره کنید.";
        errEl.hidden = false;
      }
      eqEl.textContent = "--";
      uplEl.textContent = "--";
      uplEl.className = "";
      if (posCount) posCount.textContent = "0";
      if (posList) { posList.hidden = true; posList.textContent = ""; }
      if (posEmpty) { posEmpty.textContent = "اطلاعاتی دریافت نشده است"; posEmpty.hidden = false; }
      return;
    }

    realAcctBusy = true;
    const base = activeBackendBase();
    try {
      const [balRes, posRes] = await Promise.all([
        backendFetch(`${base}/balance`, { method: "GET" }),
        backendFetch(`${base}/positions`, { method: "GET" }),
      ]);

      if (balRes.status === 401 || posRes.status === 401) {
        if (pill) { pill.textContent = "رمز اشتباه"; pill.className = "ex-status-pill off"; }
        if (errEl) {
          errEl.textContent = "رمز اشتباه است، در پروفایل درستش کن";
          errEl.hidden = false;
        }
        eqEl.textContent = "--";
        uplEl.textContent = "--";
        uplEl.className = "";
        if (posCount) posCount.textContent = "0";
        if (posList) { posList.hidden = true; posList.textContent = ""; }
        if (posEmpty) { posEmpty.textContent = "اطلاعاتی دریافت نشده است"; posEmpty.hidden = false; }
        return;
      }

      if (!balRes.ok) {
        throw new Error(balRes.data?.retMsg || balRes.data?.error || `HTTP ${balRes.status}`);
      }

      const bal = parseBybitBalancePayload(balRes.data);
      eqEl.textContent = bal.totalEquity !== null ? fmtUSD2.format(bal.totalEquity) : "--";
      uplEl.textContent = bal.totalPerpUPL !== null ? fmtSignedNum(bal.totalPerpUPL, 2) : "--";
      uplEl.className = bal.totalPerpUPL > 0 ? "green" : bal.totalPerpUPL < 0 ? "red" : "";

      if (posRes.ok) {
        const positions = parseBybitPositionsPayload(posRes.data);
        if (posCount) posCount.textContent = String(positions.length);
        if (positions.length === 0) {
          if (posList) { posList.hidden = true; posList.textContent = ""; }
          if (posEmpty) { posEmpty.textContent = "هیچ پوزیشن بازی نیست / No open positions"; posEmpty.hidden = false; }
        } else {
          if (posEmpty) posEmpty.hidden = true;
          if (posList) {
            posList.hidden = false;
            posList.textContent = "";
            for (const pos of positions) {
              const li = document.createElement("li");
              li.className = "ra-pos-row";
              const left = document.createElement("div");
              left.className = "ra-pos-left";
              const symEl = document.createElement("span");
              symEl.className = "ra-pos-sym";
              symEl.setAttribute("dir", "ltr");
              symEl.textContent = pos.symbol;
              const sideEl = document.createElement("span");
              const isBuy = pos.side.toLowerCase() === "buy";
              sideEl.className = `ra-pos-side ${isBuy ? "buy" : "sell"}`;
              sideEl.textContent = pos.side;
              left.append(symEl, sideEl);

              const right = document.createElement("div");
              right.className = "ra-pos-right";
              right.setAttribute("dir", "ltr");
              const sz = document.createElement("span");
              sz.className = "ra-pos-size";
              sz.textContent = `Size: ${pos.size}`;
              const pnl = document.createElement("span");
              pnl.className = `ra-pos-pnl ${pos.unrealisedPnl > 0 ? "green" : pos.unrealisedPnl < 0 ? "red" : ""}`;
              pnl.textContent = fmtSignedNum(pos.unrealisedPnl, 2);
              right.append(sz, pnl);

              li.append(left, right);
              posList.appendChild(li);
            }
          }
        }
      } else if (posEmpty) {
        posEmpty.textContent = posRes.data?.retMsg || posRes.data?.error || "خطا در دریافت پوزیشن‌ها";
        posEmpty.hidden = false;
        if (posList) posList.hidden = true;
      }

      if (errEl) errEl.hidden = true;
      if (pill) { pill.textContent = "متصل"; pill.className = "ex-status-pill real"; }
      if (updatedEl) updatedEl.textContent = `آخرین بروزرسانی: ${formatDubaiTime(new Date())} · 15s`;
    } catch (err) {
      if (pill) { pill.textContent = "خطا"; pill.className = "ex-status-pill off"; }
      if (errEl) {
        errEl.textContent = `خطا در دریافت اطلاعات حساب: ${err?.message || "network error"}`;
        errEl.hidden = false;
      }
      eqEl.textContent = "--";
      uplEl.textContent = "--";
      uplEl.className = "";
    } finally {
      realAcctBusy = false;
    }
  }

  function openRealTradeModal(symbol, rawSide) {
    const cleanSym = symbol === GOLD_SYMBOL ? "XAUTUSDT" : String(symbol || "").toUpperCase();
    const isBuy = String(rawSide || "").toUpperCase() === "BUY";
    const apiSide = isBuy ? "Buy" : "Sell";
    pendingRealTrade = { symbol: cleanSym, side: apiSide };

    if ($("rt-symbol")) $("rt-symbol").textContent = cleanSym;
    const sideEl = $("rt-side");
    if (sideEl) {
      sideEl.textContent = isBuy ? "BUY (Buy)" : "SELL (Sell)";
      sideEl.className = isBuy ? "green" : "red";
    }
    if ($("rt-qty")) $("rt-qty").value = "";
    const resEl = $("rt-result");
    if (resEl) { resEl.hidden = true; resEl.textContent = ""; resEl.className = "rt-result-box"; }
    const btn = $("rt-confirm-btn");
    if (btn) btn.disabled = false;

    $("real-trade-backdrop").hidden = false;
    $("real-trade-modal").hidden = false;
  }

  function closeRealTradeModal() {
    $("real-trade-backdrop").hidden = true;
    $("real-trade-modal").hidden = true;
    pendingRealTrade = null;
  }

  async function submitConfirmedRealOrder() {
    if (rtBusy || !pendingRealTrade) return;
    const resEl = $("rt-result");
    const btn = $("rt-confirm-btn");
    const qtyVal = Number($("rt-qty")?.value);

    const token = getHerangToken();
    if (!token) {
      resEl.className = "rt-result-box err";
      resEl.textContent = "رمز اشتباه است، در پروفایل درستش کن";
      resEl.hidden = false;
      return;
    }
    if (!Number.isFinite(qtyVal) || qtyVal <= 0) {
      resEl.className = "rt-result-box err";
      resEl.textContent = "لطفاً مقدار (qty) معتبر بزرگ‌تر از صفر وارد کنید.";
      resEl.hidden = false;
      return;
    }

    rtBusy = true;
    btn.disabled = true;
    resEl.className = "rt-result-box";
    resEl.textContent = "در حال ارسال سفارش واقعی به Bybit…";
    resEl.hidden = false;

    try {
      const { ok, status, data } = await backendFetch(`${activeBackendBase()}/order`, {
        method: "POST",
        body: JSON.stringify({
          confirm: "REAL",
          symbol: pendingRealTrade.symbol,
          side: pendingRealTrade.side,
          qty: qtyVal,
        }),
      });

      if (status === 401) {
        resEl.className = "rt-result-box err";
        resEl.textContent = "رمز اشتباه است، در پروفایل درستش کن";
        return;
      }

      const retMsg = data?.retMsg ?? data?.result?.retMsg ?? data?.message ?? data?.error ?? `HTTP ${status}`;
      const isOk = ok && (data?.retCode === undefined || data?.retCode === 0) && data?.ok !== false;
      resEl.className = `rt-result-box ${isOk ? "ok" : "err"}`;
      resEl.textContent = `retMsg: ${retMsg}`;
      if (isOk) {
        playBeeps(3);
        logAlertEvent("trade", `REAL ${pendingRealTrade.symbol} ${pendingRealTrade.side}`, `qty ${qtyVal} | ${retMsg}`);
        refreshRealAccountCard();
      } else {
        logAlertEvent("risk", `خطای REAL ${pendingRealTrade.symbol}`, String(retMsg));
      }
    } catch (err) {
      resEl.className = "rt-result-box err";
      resEl.textContent = `خطا در ارسال سفارش: ${err?.message || "network error"}`;
    } finally {
      rtBusy = false;
      btn.disabled = false;
    }
  }

  function renderExchangeConnections() {
    const statusEl = $("conn-server-status");
    const urlEl = $("conn-server-url");
    const badgeEl = $("conn-backend-badge");
    const settingsPill = $("settings-backend-pill");
    const listEl = $("exchange-cards-list");

    const ok = Boolean(backendHealth && backendHealth.ok);
    if (statusEl) {
      if (ok) {
        statusEl.textContent = backendHealth.emergencyStop ? "ONLINE · EMERGENCY STOP" : "CONNECTED";
        statusEl.className = backendHealth.emergencyStop ? "red backend-val" : "green backend-val";
      } else {
        statusEl.textContent = backendUrl ? (backendLastError ? "ERROR / OFFLINE" : "NOT CONNECTED") : "NOT CONNECTED";
        statusEl.className = "amber backend-val";
      }
    }
    if (urlEl) {
      urlEl.textContent = backendUrl || "تنظیم نشده (در تب تنظیمات)";
      urlEl.className = `mono-xs backend-val ${backendUrl ? "" : "muted"}`;
    }
    if (badgeEl) badgeEl.textContent = ok ? "Backend OK" : "Offline";
    if (settingsPill) {
      settingsPill.textContent = ok ? "Connected" : "Offline";
      settingsPill.style.color = ok ? "var(--green-soft)" : "";
    }

    if (!listEl) return;
    listEl.textContent = "";

    for (const def of EXCHANGE_DEFS) {
      const meta = ok && backendHealth.exchanges ? backendHealth.exchanges[def.id] : null;
      const bal = exchangeBalances[def.id] || null;

      let pillClass = "off";
      let pillText = "متصل نیست";
      if (def.id === "ourbit") {
        pillClass = "unavailable";
        pillText = "غیرفعال (بدون مستندات)";
      } else if (bal && bal.status === "connected_testnet") {
        pillClass = "testnet";
        pillText = "متصل تست‌نت";
      } else if (bal && bal.status === "connected_real") {
        pillClass = "real";
        pillText = "متصل واقعی";
      } else if (ok && meta) {
        if (meta.hasTestnetKeys) {
          pillClass = "testnet";
          pillText = "متصل تست‌نت";
        } else if (meta.hasRealKeys) {
          pillClass = "real";
          pillText = "متصل واقعی";
        } else {
          pillClass = "off";
          pillText = "متصل نیست";
        }
      }

      const card = document.createElement("div");
      card.className = "ex-card";
      card.dataset.exchange = def.id;

      const head = document.createElement("div");
      head.className = "ex-card-head";
      const titleWrap = document.createElement("div");
      titleWrap.className = "ex-title-wrap";
      const nm = document.createElement("span");
      nm.className = "ex-name";
      nm.textContent = `${def.nameFa} · ${def.name}`;
      const rl = document.createElement("span");
      rl.className = "ex-role";
      rl.textContent = def.role;
      titleWrap.append(nm, rl);

      const pill = document.createElement("span");
      pill.className = `ex-status-pill ${pillClass}`;
      pill.textContent = pillText;
      head.append(titleWrap, pill);

      const balRow = document.createElement("div");
      balRow.className = "ex-balance-row";
      const balLbl = document.createElement("span");
      balLbl.className = "ex-bal-lbl";
      balLbl.textContent = def.id === "ourbit" ? "موجودی" : "موجودی (فقط از سرور امن)";
      const balVal = document.createElement("strong");
      balVal.className = "ex-bal-val";
      balVal.setAttribute("dir", "ltr");
      if (bal && Number.isFinite(bal.equityUsd)) {
        balVal.textContent = fmtUSD2.format(bal.equityUsd);
      } else {
        balVal.textContent = "--";
      }
      balRow.append(balLbl, balVal);

      const guideMap = {
        bybit: {
          fa: "ابتدا در حساب تست‌نت کلید بسازید و فقط اجازه معامله را فعال کنید.",
          rules: "Trade: ON · Withdraw: OFF · IP Restriction: ON",
          env: "BYBIT_TESTNET_API_KEY / BYBIT_TESTNET_API_SECRET",
        },
        toobit: {
          fa: "توبیت محیط Testnet اختصاصی ندارد. فعلاً فقط کلید Read-Only بسازید.",
          rules: "Read-Only: ON · Withdraw: OFF",
          env: "TOOBIT_API_KEY / TOOBIT_API_SECRET",
        },
        mexc: {
          fa: "MEXC برای Spot v3 تست‌نت عمومی ندارد. فعلاً کلید Spot Read-Only بسازید.",
          rules: "Spot Read-Only: ON · Withdraw: OFF",
          env: "MEXC_API_KEY / MEXC_API_SECRET",
        },
        bingx: {
          fa: "BingX دمو VST برای فیوچرز USDT-M دارد. فعلاً کلید Read-Only بسازید.",
          rules: "Read-Only: ON · Withdraw: OFF · VST Demo",
          env: "BINGX_API_KEY / BINGX_API_SECRET",
        },
        ourbit: {
          fa: "مستندات عمومی رسمی REST API و محیط Testnet برای Ourbit تأیید نشده است؛ غیرفعال تا انتشار مستندات رسمی.",
          rules: "Status: Unavailable (no fake connection)",
          env: "—",
        },
      };

      const actions = document.createElement("div");
      actions.className = "ex-actions-split";

      if (def.id !== "ourbit") {
        const balWrap = document.createElement("div");
        balWrap.className = "ex-bal-btn-wrap";
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `btn btn-xs ${ok ? "btn-gold-outline" : "btn-disabled-grey"}`;
        btn.textContent = "دریافت موجودی";
        btn.disabled = !ok;
        btn.addEventListener("click", () => fetchExchangeBalance(def.id));
        balWrap.appendChild(btn);
        if (!ok) {
          const hint = document.createElement("span");
          hint.className = "ex-disabled-hint";
          hint.textContent = "اول سرور را وصل کن";
          balWrap.appendChild(hint);
        }
        actions.appendChild(balWrap);
      }

      const guideBtn = document.createElement("button");
      guideBtn.type = "button";
      guideBtn.className = "btn btn-ghost btn-xs ex-guide-toggle";
      const isOpen = openGuideExchangeId === def.id;
      guideBtn.textContent = isOpen ? "بستن راهنما ▲" : "راهنما ▼";
      guideBtn.addEventListener("click", () => {
        openGuideExchangeId = isOpen ? null : def.id;
        renderExchangeConnections();
      });
      actions.appendChild(guideBtn);

      card.append(head, balRow, actions);

      if (bal && bal.error) {
        const errP = document.createElement("p");
        errP.className = "ex-note";
        errP.style.color = "var(--amber)";
        errP.textContent = bal.error;
        card.appendChild(errP);
      }

      if (isOpen) {
        const g = guideMap[def.id];
        const acc = document.createElement("div");
        acc.className = "ex-accordion-body";
        const pFa = document.createElement("p");
        pFa.className = "ex-acc-fa";
        pFa.textContent = g.fa;
        const pRules = document.createElement("div");
        pRules.className = "ex-acc-code";
        pRules.setAttribute("dir", "ltr");
        pRules.textContent = g.rules;
        acc.append(pFa, pRules);
        if (g.env && g.env !== "—") {
          const pEnv = document.createElement("div");
          pEnv.className = "ex-acc-env";
          pEnv.setAttribute("dir", "ltr");
          pEnv.textContent = g.env;
          acc.appendChild(pEnv);
        }
        card.appendChild(acc);
      }

      listEl.appendChild(card);
    }
  }

  async function checkBackendHealth(showFeedback = false) {
    const fb = $("backend-test-feedback");
    if (!backendUrl) {
      backendHealth = null;
      backendLastError = "";
      renderExchangeConnections();
      renderAutopilotAndStats();
      if (showFeedback && fb) {
        fb.textContent = "ابتدا آدرس HTTPS سرور Worker را وارد کنید.";
        fb.style.color = "var(--amber)";
        fb.hidden = false;
      }
      return false;
    }

    try {
      const t0 = performance.now();
      const hRes = await backendFetch(`${backendUrl}/health`, { method: "GET" }, 8000);
      if (hRes.status === 401) throw new Error("رمز اشتباه است، در پروفایل درستش کن");
      const data = hRes.data;
      if (!data || data.ok !== true) throw new Error("پاسخ نامعتبر از /health");
      const ms = Math.round(performance.now() - t0);
      backendHealth = data;
      backendLastError = "";
      if (data.emergencyStop) emergencyStopped = true;
      renderExchangeConnections();
      renderAutopilotAndStats();
      if (showFeedback && fb) {
        fb.textContent = `اتصال موفق (${ms}ms) · Stop=${data.emergencyStop ? "ON" : "OFF"} · TestnetOrder=${data.testnetOrderPassed ? "OK" : "NO"}`;
        fb.style.color = "var(--green-soft)";
        fb.hidden = false;
      }
      return true;
    } catch (err) {
      backendHealth = null;
      backendLastError = err?.message || "Connection failed";
      renderExchangeConnections();
      renderAutopilotAndStats();
      if (showFeedback && fb) {
        fb.textContent = `خطا در اتصال به Backend: ${backendLastError}`;
        fb.style.color = "var(--red-soft)";
        fb.hidden = false;
      }
      return false;
    }
  }

  async function fetchExchangeBalance(exchangeId) {
    if (!backendUrl || !backendHealth?.ok || exchangeId === "ourbit") return;
    try {
      const bRes = await backendFetch(`${backendUrl}/balance?exchange=${encodeURIComponent(exchangeId)}`, { method: "GET" }, 9000);
      if (bRes.status === 401) throw new Error("رمز اشتباه است، در پروفایل درستش کن");
      const data = bRes.data;
      if (!data?.ok) {
        exchangeBalances[exchangeId] = { error: data?.error || "خطا در دریافت موجودی" };
      } else {
        exchangeBalances[exchangeId] = {
          status: data.status,
          mode: data.mode,
          equityUsd: data.equityUsd,
          availableUsd: data.availableUsd,
          updatedAt: data.updatedAt,
          error: "",
        };
      }
    } catch (err) {
      exchangeBalances[exchangeId] = { error: err?.message || "خطا در ارتباط با سرور امن" };
    }
    renderExchangeConnections();
  }

  async function refreshAllExchanges() {
    const ok = await checkBackendHealth(false);
    if (!ok) return;
    for (const def of EXCHANGE_DEFS) {
      if (def.id === "ourbit") continue;
      if (backendHealth.exchanges?.[def.id]?.configured) {
        await fetchExchangeBalance(def.id);
      }
    }
  }

  async function executeRealOrderViaBackend(symbol, sig) {
    if (realApBusy || !backendUrl || !backendHealth?.ok) return;
    realApBusy = true;
    const statusEl = $("real-ap-status");
    try {
      const oRes = await backendFetch(`${backendUrl}/order`, {
        method: "POST",
        body: JSON.stringify({
          confirm: "REAL",
          exchange: "bybit",
          mode: "real",
          symbol: symbol === GOLD_SYMBOL ? "XAUTUSDT" : symbol,
          side: sig.action === "BUY" ? "Buy" : "Sell",
          entryPrice: sig.entry,
          stopLoss: sig.sl,
          takeProfit: sig.tp1,
          riskPct: 0.5,
        }),
      });
      const data = oRes.data;
      if (oRes.status === 401) throw new Error("رمز اشتباه است، در پروفایل درستش کن");
      if (!oRes.ok || (data?.ok === false)) throw new Error(data?.retMsg || data?.error || `HTTP ${oRes.status}`);
      lastSigKeyByMarket[`REAL:${symbol}`] = sig.candleKey;
      saveJSON(KEYS.LAST_SIG_MAP, lastSigKeyByMarket);
      if (statusEl) statusEl.textContent = `سفارش واقعی ${symbol} ${sig.action} ثبت شد (#${data.orderId || "-"})`;
      playBeeps(5);
      showGlobalBanner(sig.action === "BUY" ? "green" : "red", `سفارش واقعی ${symbol} ${sig.action}`, `SL ${fmtCoinPrice(sig.sl)} · Risk $${data.riskUsd ?? "-"}`);
      logAlertEvent("trade", `REAL ${symbol} ${sig.action}`, `Order ${data.orderId || "-"} | SL ${fmtCoinPrice(sig.sl)}`);
    } catch (err) {
      if (statusEl) statusEl.textContent = `خطای سفارش واقعی: ${err?.message || "unknown"}`;
      playBeeps(5);
      showGlobalBanner("red", "خطا در سفارش واقعی / Real Order Error", String(err?.message || "Failed"));
      logAlertEvent("risk", `خطای REAL ${symbol}`, String(err?.message || "Failed"));
    } finally {
      realApBusy = false;
    }
  }

  async function triggerGlobalEmergencyStop() {
    apEnabledByMarket = {};
    realApEnabled = false;
    emergencyStopped = true;
    saveJSON(KEYS.AP_ENABLED_MAP, apEnabledByMarket);
    for (const sym of Object.keys(openTradesByMarket)) {
      const p = marketState[sym]?.lastPrice;
      closePaperTrade(sym, Number.isFinite(p) ? p : openTradesByMarket[sym].entry, "Emergency Stop", new Date());
    }
    if (backendUrl) {
      try {
        await backendFetch(`${backendUrl}/emergency-stop`, {
          method: "POST",
          body: JSON.stringify({ active: true }),
        });
        if (backendHealth) backendHealth.emergencyStop = true;
      } catch {
        // Local emergency stop stays active even if network fails
      }
    }
    playBeeps(5);
    showGlobalBanner("red", "توقف فوری فعال شد / Emergency Stop", "تمام اتوپایلوت‌های مجازی و واقعی متوقف شدند.");
    logAlertEvent("risk", "توقف فوری / Emergency Stop", "All autopilots stopped");
    renderExchangeConnections();
    renderAutopilotAndStats();
  }

  function syncSettingsUI() {
    $("setting-risk").value = String(settings.riskPct);
    $("setting-daily-loss").value = String(settings.maxDailyLossPct);
    $("setting-timeframe").value = settings.timeframe;
    $("setting-lang").value = settings.lang;
    $("setting-clock").value = settings.clock24 ? "24" : "12";
    $("setting-sound").checked = settings.soundEnabled;
    if ($("setting-backend-url")) $("setting-backend-url").value = backendUrl;
    if ($("setting-herang-token")) $("setting-herang-token").value = getHerangToken();
    $("toggle-signal-alert").checked = settings.signalAlerts;
    $("toggle-trade-alert").checked = settings.tradeAlerts;
    document.querySelectorAll(".tf-btn").forEach((b) => b.classList.toggle("active", b.dataset.tf === settings.timeframe));
    applyLanguage();
  }

  function exportJournalCSV() {
    const trades = journalScope === "ALL" ? getAllClosedTrades() : (journalsByMarket[activeMarket] || []);
    const header = ["symbol", "time_utc", "side", "entry", "exit", "sl", "tp1", "tp2", "pnl_usd", "reason", "balance_after", "entry_reason"];
    const rows = [header.join(",")];
    for (const t of trades) {
      const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
      rows.push([esc(t.symbol), esc(t.closedAt), esc(t.side), t.entry, t.exit, t.sl, t.tp1, t.tp2, t.pnl, esc(t.reason), t.balanceAfter, esc(t.entryReason)].join(","));
    }
    const blob = new Blob(["\uFEFF" + rows.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `herang-journal-${journalScope === "ALL" ? "all" : activeMarket}-${fmtIsoDay.format(new Date())}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  // Clock
  function renderClock() {
    const now = new Date();
    const timeStr = formatDubaiTime(now, true);
    if ($("clock-time")) $("clock-time").textContent = timeStr;
    if ($("home-dxb-clock")) $("home-dxb-clock").textContent = `DXB ${timeStr}`;
    if ($("drawer-dubai-clock")) $("drawer-dubai-clock").textContent = `DXB ${timeStr}`;
    const dk = fmtIsoDay.format(now);
    if (dk !== lastDateKey) {
      lastDateKey = dk;
      if ($("date-en")) $("date-en").textContent = fmtDateEn.format(now);
      if ($("date-fa")) $("date-fa").textContent = formatDubaiDateFa(now);
    }
  }
  function startClock() {
    if (tickTimer) clearTimeout(tickTimer);
    renderClock();
    tickTimer = setTimeout(startClock, 1000 - (Date.now() % 1000));
  }

  // Splash Screen (2.5s animated 3D glass H, tap to skip, first open per session only)
  function initSplash() {
    const splash = $("splash-screen");
    if (!splash) return;
    let seen = false;
    try { seen = sessionStorage.getItem("herang_splash_seen") === "1"; } catch {}
    if (seen) {
      splash.hidden = true;
      return;
    }

    splash.hidden = false;
    splash.classList.remove("fade-out");
    let closed = false;
    const closeSplash = () => {
      if (closed) return;
      closed = true;
      try { sessionStorage.setItem("herang_splash_seen", "1"); } catch {}
      splash.classList.add("fade-out");
      setTimeout(() => { splash.hidden = true; }, 560);
    };

    splash.addEventListener("click", closeSplash);
    setTimeout(closeSplash, 2500);
  }

  // Drawer & AI Modal helpers
  function openDrawer() {
    $("drawer-backdrop").hidden = false;
    $("nav-drawer").hidden = false;
  }
  function closeDrawer() {
    $("drawer-backdrop").hidden = true;
    $("nav-drawer").hidden = true;
  }
  function openAIModal() {
    const st = marketState[activeMarket];
    const sig = evaluateSignal(activeMarket, st?.lastPrice ?? NaN);
    $("ai-mkt").textContent = activeMarket;
    $("ai-price").textContent = Number.isFinite(st?.lastPrice) ? fmtCoinPrice(st.lastPrice) : "--";
    $("ai-status").textContent = isCrypto(activeMarket) ? "۲۴/۷ باز" : st?.status === "closed" ? "بسته" : st?.status === "open" ? "باز" : "بررسی";
    $("ai-signal").textContent = sig.action === "BUY" ? "خرید BUY (3/3)" : sig.action === "SELL" ? "فروش SELL (3/3)" : `صبر کن WAIT (${sig.conditionsMet}/3)`;
    $("ai-reason").textContent = sig.reasonFa;
    $("ai-modal-backdrop").hidden = false;
    $("ai-modal").hidden = false;
  }
  function closeAIModal() {
    $("ai-modal-backdrop").hidden = true;
    $("ai-modal").hidden = true;
  }

  // Navigation (5 bottom tabs + Profile sub-navigation)
  function switchProfileSub(sub) {
    document.querySelectorAll(".subnav-pill").forEach((b) => {
      b.classList.toggle("active", b.dataset.sub === sub);
    });
    document.querySelectorAll(".sub-panel").forEach((p) => {
      p.hidden = p.id !== `sub-${sub}`;
    });
    if (sub === "autopilot" || sub === "journal") renderAutopilotAndStats();
    if (sub === "risk") { renderAlertUI(); renderAlertHistory(); }
    if (sub === "connect") renderExchangeConnections();
  }

  function switchTab(tab) {
    activeTab = tab;
    document.querySelectorAll(".nav-btn-5").forEach((b) => {
      const active = b.dataset.tab === tab;
      b.classList.toggle("active", active);
      b.setAttribute("aria-selected", String(active));
    });
    document.querySelectorAll(".tab-panel").forEach((p) => { p.hidden = p.id !== `tab-${tab}`; });
    const bar = $("market-selector-bar");
    if (bar) bar.hidden = !(tab === "market" || tab === "signals" || tab === "profile");

    if (tab === "home") { updateHomeSnapshot(); refreshRealAccountCard(); }
    if (tab === "market") renderMainChart();
    if (tab === "top50") {
      if (top50Coins.length === 0) refreshTop50();
      else renderTop50List();
    }
    if (tab === "profile") renderAutopilotAndStats();
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  function switchMode(mode) {
    if (mode === "connect") {
      switchTab("profile");
      switchProfileSub("connect");
      return;
    }
    document.querySelectorAll(".mode-tab").forEach((b) => {
      const active = b.dataset.mode === mode;
      b.classList.toggle("active", active);
      b.setAttribute("aria-selected", String(active));
    });
    document.querySelectorAll(".mode-panel").forEach((p) => { p.hidden = p.id !== `mode-${mode}`; });
    if (mode === "paper") renderAutopilotAndStats();
  }

  function bindEvents() {
    document.querySelectorAll(".nav-btn-5").forEach((b) => b.addEventListener("click", () => switchTab(b.dataset.tab)));
    document.querySelectorAll(".subnav-pill").forEach((b) => b.addEventListener("click", () => switchProfileSub(b.dataset.sub)));
    document.querySelectorAll(".mode-tab").forEach((b) => b.addEventListener("click", () => switchMode(b.dataset.mode)));
    $("goto-connect-btn").addEventListener("click", () => { switchTab("profile"); switchProfileSub("connect"); });

    // Topbar controls
    $("menu-open-btn").addEventListener("click", openDrawer);
    $("drawer-close-btn").addEventListener("click", closeDrawer);
    $("drawer-backdrop").addEventListener("click", closeDrawer);
    $("brand-home-btn").addEventListener("click", () => switchTab("home"));
    $("charge-btn").addEventListener("click", () => {
      switchTab("profile");
      switchProfileSub("autopilot");
      showGlobalBanner("gold", "موجودی مجازی (فاز ۱) / Virtual Paper Balance", `Current paper balance: ${fmtUSD2.format(paperBalance)} · No real deposits in Phase 1.`);
    });
    $("bell-btn").addEventListener("click", () => {
      unreadAlertsCount = 0;
      updateHomeSnapshot();
      switchTab("profile");
      switchProfileSub("risk");
    });

    // Drawer links
    document.querySelectorAll("[data-goto-tab]").forEach((btn) => {
      btn.addEventListener("click", () => { closeDrawer(); switchTab(btn.dataset.gotoTab); });
    });
    document.querySelectorAll("[data-goto-profile]").forEach((btn) => {
      btn.addEventListener("click", () => { closeDrawer(); switchTab("profile"); switchProfileSub(btn.dataset.gotoProfile); });
    });

    // Home quick actions & showcase
    $("qa-trade").addEventListener("click", () => { switchTab("profile"); switchProfileSub("autopilot"); });
    $("qa-ai").addEventListener("click", openAIModal);
    $("qa-gold").addEventListener("click", () => { selectMarket(GOLD_SYMBOL); switchTab("signals"); });
    $("qa-top50").addEventListener("click", () => switchTab("top50"));
    $("home-cta-signals").addEventListener("click", () => switchTab("signals"));
    $("home-card-live").addEventListener("click", () => switchTab("market"));
    $("home-card-paper").addEventListener("click", () => { switchTab("profile"); switchProfileSub("autopilot"); });

    // Floating AI Robot Button & Modal
    $("floating-ai-btn").addEventListener("click", openAIModal);
    $("ai-modal-close").addEventListener("click", closeAIModal);
    $("ai-modal-backdrop").addEventListener("click", closeAIModal);
    $("ai-scan-btn").addEventListener("click", () => { closeAIModal(); switchTab("top50"); runTop50Scanner(); });
    $("ai-open-signals-btn").addEventListener("click", () => { closeAIModal(); switchTab("signals"); });

    document.querySelectorAll(".mkt-pill").forEach((b) => {
      b.addEventListener("click", () => { if (b.dataset.market) selectMarket(b.dataset.market); });
    });

    document.querySelectorAll(".tf-btn").forEach((b) => {
      b.addEventListener("click", () => {
        settings.timeframe = b.dataset.tf;
        persistSettings();
        syncSettingsUI();
        loadMarketHistory(activeMarket);
        renderMainChart();
        renderSignalTab(evaluateSignal(activeMarket, marketState[activeMarket]?.lastPrice ?? NaN));
      });
    });

    $("global-banner-dismiss").addEventListener("click", () => { $("global-banner").hidden = true; });

    // Top 50 search / sort / scan
    $("top50-search").addEventListener("input", (e) => { top50Search = e.target.value; renderTop50List(); });
    $("sort-volume-btn").addEventListener("click", () => {
      top50Sort = "volume";
      $("sort-volume-btn").classList.add("active");
      $("sort-confidence-btn").classList.remove("active");
      renderTop50List();
    });
    $("sort-confidence-btn").addEventListener("click", () => {
      top50Sort = "confidence";
      $("sort-confidence-btn").classList.add("active");
      $("sort-volume-btn").classList.remove("active");
      renderTop50List();
    });
    $("scan-top50-btn").addEventListener("click", runTop50Scanner);
    $("scanner-close-btn").addEventListener("click", () => { $("scanner-box").hidden = true; });

    // Journal scope toggle
    $("scope-all-btn").addEventListener("click", () => { journalScope = "ALL"; renderAutopilotAndStats(); });
    $("scope-market-btn").addEventListener("click", () => { journalScope = "MARKET"; renderAutopilotAndStats(); });

    // Log & Copy Time button removed in v14 audit

    // Autopilot toggle & Emergency Stop
    $("autopilot-toggle").addEventListener("click", () => {
      ensureAudio();
      const cur = Boolean(apEnabledByMarket[activeMarket]);
      apEnabledByMarket[activeMarket] = !cur;
      if (apEnabledByMarket[activeMarket]) {
        emergencyStopped = false;
        if (dailyLossHaltedDay === fmtIsoDay.format(new Date())) {
          apEnabledByMarket[activeMarket] = false;
          showGlobalBanner("red", "سقف ضرر روزانه فعال است / Daily Limit Active", "تا فردا یا ریست حساب مجازی امکان فعال‌سازی نیست.");
        }
      }
      saveJSON(KEYS.AP_ENABLED_MAP, apEnabledByMarket);
      renderAutopilotAndStats();
    });

    $("emergency-stop-btn").addEventListener("click", triggerGlobalEmergencyStop);
    if ($("settings-emergency-stop-btn")) {
      $("settings-emergency-stop-btn").addEventListener("click", triggerGlobalEmergencyStop);
    }

    // Profile APP_TOKEN save / clear (stored ONLY in localStorage herang_token)
    if ($("herang-token-form")) {
      $("herang-token-form").addEventListener("submit", (e) => {
        e.preventDefault();
        const val = ($("herang-token-input")?.value || "").trim();
        if (!val) {
          renderHerangTokenUI("لطفاً رمز APP_TOKEN را وارد کنید.", true);
          return;
        }
        setHerangToken(val);
        renderHerangTokenUI("ذخیره شد ✓ در حال بروزرسانی حساب واقعی…", false);
        refreshRealAccountCard();
      });
    }
    if ($("herang-token-clear-btn")) {
      $("herang-token-clear-btn").addEventListener("click", () => {
        setHerangToken("");
        if ($("herang-token-input")) $("herang-token-input").value = "";
        renderHerangTokenUI("رمز پاک شد.", false);
        refreshRealAccountCard();
      });
    }
    if ($("real-acct-refresh-btn")) {
      $("real-acct-refresh-btn").addEventListener("click", refreshRealAccountCard);
    }

    // Real trade button on main active signal card & confirm modal
    if ($("signal-real-trade-btn")) {
      $("signal-real-trade-btn").addEventListener("click", () => {
        const b = $("signal-real-trade-btn");
        if (b.dataset.symbol && (b.dataset.side === "BUY" || b.dataset.side === "SELL")) {
          openRealTradeModal(b.dataset.symbol, b.dataset.side);
        }
      });
    }
    if ($("rt-close-btn")) $("rt-close-btn").addEventListener("click", closeRealTradeModal);
    if ($("rt-cancel-btn")) $("rt-cancel-btn").addEventListener("click", closeRealTradeModal);
    if ($("real-trade-backdrop")) $("real-trade-backdrop").addEventListener("click", closeRealTradeModal);
    if ($("rt-confirm-btn")) $("rt-confirm-btn").addEventListener("click", submitConfirmedRealOrder);

    // Backend connection controls (URL only — NEVER API keys!)
    if ($("conn-refresh-all-btn")) {
      $("conn-refresh-all-btn").addEventListener("click", refreshAllExchanges);
    }
    if ($("conn-goto-settings-btn")) {
      $("conn-goto-settings-btn").addEventListener("click", () => { switchTab("profile"); switchProfileSub("settings"); });
    }
    // Settings Cloudflare card token Save button (stored in localStorage herang_token)
    if ($("setting-herang-token-save-btn")) {
      $("setting-herang-token-save-btn").addEventListener("click", () => {
        const val = ($("setting-herang-token")?.value || "").trim();
        const stEl = $("setting-herang-token-status");
        if (!val) {
          if (stEl) {
            stEl.textContent = "لطفاً رمز APP_TOKEN را وارد کنید.";
            stEl.style.color = "var(--red-soft)";
            stEl.hidden = false;
          }
          return;
        }
        setHerangToken(val);
        if ($("herang-token-input")) $("herang-token-input").value = val;
        renderHerangTokenUI("ذخیره شد ✓ در حال بروزرسانی حساب واقعی…", false);
        if (stEl) {
          stEl.textContent = "رمز ذخیره شد ✓";
          stEl.style.color = "var(--green-soft)";
          stEl.hidden = false;
        }
        refreshRealAccountCard();
      });
    }

    if ($("test-backend-btn")) {
      $("test-backend-btn").addEventListener("click", async () => {
        const raw = String($("setting-backend-url").value || "").trim().replace(/\/+$/, "");
        const fb = $("backend-test-feedback");
        if (!isValidBackendUrl(raw)) {
          fb.textContent = "آدرس نامعتبر! فقط آدرس HTTPS سرور Worker مجاز است (هرگز کلید API وارد نکنید).";
          fb.style.color = "var(--red-soft)";
          fb.hidden = false;
          return;
        }
        backendUrl = raw;
        saveJSON(KEYS.BACKEND_URL, backendUrl);

        // Save typed token if user entered one without clicking Save first
        const typedTok = ($("setting-herang-token")?.value || "").trim();
        if (typedTok && typedTok !== getHerangToken()) {
          setHerangToken(typedTok);
          if ($("herang-token-input")) $("herang-token-input").value = typedTok;
          renderHerangTokenUI();
        }

        const pill = $("settings-backend-pill");
        fb.textContent = "در حال تست اتصال به /balance…";
        fb.style.color = "var(--ink-muted)";
        fb.hidden = false;

        try {
          const t0 = performance.now();
          const bRes = await backendFetch(`${backendUrl}/balance`, { method: "GET" }, 9000);
          const ms = Math.round(performance.now() - t0);
          if (bRes.status === 401) {
            if (pill) { pill.textContent = "401 Error"; pill.style.color = "var(--red-soft)"; }
            fb.textContent = "رمز اشتباه است، در پروفایل درستش کن";
            fb.style.color = "var(--red-soft)";
            refreshRealAccountCard();
            return;
          }
          if (!bRes.ok) {
            const msg = bRes.data?.retMsg || bRes.data?.error || `HTTP ${bRes.status}`;
            if (pill) { pill.textContent = "Error"; pill.style.color = "var(--red-soft)"; }
            fb.textContent = `خطا در /balance: ${msg}`;
            fb.style.color = "var(--red-soft)";
            return;
          }
          const bal = parseBybitBalancePayload(bRes.data);
          const eqTxt = bal.totalEquity !== null ? fmtUSD2.format(bal.totalEquity) : "--";
          const uplTxt = bal.totalPerpUPL !== null ? fmtSignedNum(bal.totalPerpUPL, 2) : "--";
          if (pill) { pill.textContent = "Connected"; pill.style.color = "var(--green-soft)"; }
          fb.textContent = `اتصال موفق (${ms}ms) · Equity: ${eqTxt} · UPL: ${uplTxt}`;
          fb.style.color = "var(--green-soft)";
          refreshRealAccountCard();
        } catch (err) {
          if (pill) { pill.textContent = "Offline"; pill.style.color = "var(--red-soft)"; }
          fb.textContent = `خطا در اتصال به /balance: ${err?.message || "network error"}`;
          fb.style.color = "var(--red-soft)";
        }
      });
    }
    if ($("clear-backend-btn")) {
      $("clear-backend-btn").addEventListener("click", () => {
        backendUrl = "";
        backendHealth = null;
        backendLastError = "";
        exchangeBalances = {};
        realApEnabled = false;
        saveJSON(KEYS.BACKEND_URL, null);
        if ($("setting-backend-url")) $("setting-backend-url").value = "";
        const fb = $("backend-test-feedback");
        if (fb) { fb.textContent = "آدرس سرور حذف شد."; fb.style.color = "var(--ink-muted)"; fb.hidden = false; }
        renderExchangeConnections();
        renderAutopilotAndStats();
      });
    }
    if ($("real-ap-toggle")) {
      $("real-ap-toggle").addEventListener("click", () => {
        const ok = backendHealth?.ok && backendHealth?.testnetOrderPassed && backendHealth?.realTradingEnabled && getAllClosedTrades().length >= REAL_MODE_REQUIRED_TRADES;
        if (!ok) {
          realApEnabled = false;
          showGlobalBanner("red", "حالت واقعی قفل است", "ابتدا هر ۳ شرط امنیتی باید تکمیل شوند.");
          renderAutopilotAndStats();
          return;
        }
        realApEnabled = !realApEnabled;
        if (realApEnabled) emergencyStopped = false;
        renderAutopilotAndStats();
      });
    }

    // Risk calc
    ["calc-balance", "calc-risk", "calc-entry", "calc-sl"].forEach((id) => {
      $(id).addEventListener("input", updateRiskCalcUI);
      $(id).addEventListener("change", updateRiskCalcUI);
    });
    $("calc-fill-live-btn").addEventListener("click", () => {
      const p = marketState[activeMarket]?.lastPrice;
      if (Number.isFinite(p)) {
        $("calc-balance").value = paperBalance.toFixed(2);
        $("calc-risk").value = String(settings.riskPct);
        $("calc-entry").value = p.toFixed(priceDecimals(p));
        const dist = computeStopDistance(activeMarket, p, settings.timeframe);
        $("calc-sl").value = (p - dist).toFixed(priceDecimals(p));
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
      currentAlert = { symbol: activeMarket, target: val, direction: alertDirection, createdAt: new Date().toISOString(), triggered: false, triggeredAt: null, triggeredPrice: null };
      saveJSON(KEYS.ALERT, currentAlert);
      $("alert-target-input").value = "";
      renderAlertUI();
    });

    $("delete-alert-btn").addEventListener("click", () => { currentAlert = null; saveJSON(KEYS.ALERT, null); renderAlertUI(); });
    $("test-sound-btn").addEventListener("click", () => {
      const ok = playBeeps(5, true);
      const fb = $("sound-feedback");
      fb.textContent = ok ? "پخش ۵ بوق تست و ویبره · Playing 5 beeps" : "تست ویبره ارسال شد · Vibration test sent";
      fb.hidden = false;
      setTimeout(() => { fb.hidden = true; }, 2600);
    });
    $("toggle-signal-alert").addEventListener("change", (e) => { settings.signalAlerts = e.target.checked; persistSettings(); });
    $("toggle-trade-alert").addEventListener("change", (e) => { settings.tradeAlerts = e.target.checked; persistSettings(); });
    $("clear-alert-history-btn").addEventListener("click", () => { alertHistory = []; saveJSON(KEYS.ALERT_HISTORY, []); renderAlertHistory(); updateHomeSnapshot(); });

    $("export-journal-btn").addEventListener("click", exportJournalCSV);

    // Settings
    $("setting-risk").addEventListener("change", (e) => { settings.riskPct = parseFloat(e.target.value); persistSettings(); renderAutopilotAndStats(); });
    $("setting-daily-loss").addEventListener("change", (e) => { settings.maxDailyLossPct = parseFloat(e.target.value); persistSettings(); renderAutopilotAndStats(); });
    $("setting-timeframe").addEventListener("change", (e) => {
      settings.timeframe = e.target.value;
      persistSettings(); syncSettingsUI();
      loadMarketHistory(activeMarket);
      renderMainChart(); renderSignalTab(evaluateSignal(activeMarket, marketState[activeMarket]?.lastPrice ?? NaN));
    });
    $("setting-lang").addEventListener("change", (e) => { settings.lang = e.target.value; persistSettings(); applyLanguage(); });
    $("setting-clock").addEventListener("change", (e) => {
      settings.clock24 = e.target.value === "24";
      persistSettings(); renderClock(); renderPriceHero(); renderMainChart(); renderAlertUI(); renderAlertHistory(); renderAutopilotAndStats();
    });
    $("setting-sound").addEventListener("change", (e) => { settings.soundEnabled = e.target.checked; persistSettings(); });

    $("reset-paper-btn").addEventListener("click", () => {
      const btn = $("reset-paper-btn");
      if (!resetArmed) {
        resetArmed = true;
        btn.textContent = "تأیید ریست؟ / Tap again to confirm";
        if (resetTimer) clearTimeout(resetTimer);
        resetTimer = setTimeout(() => { resetArmed = false; btn.textContent = "ریست حساب مجازی / Reset Paper Account"; }, 4000);
        return;
      }
      if (resetTimer) clearTimeout(resetTimer);
      resetArmed = false;
      btn.textContent = "ریست حساب مجازی / Reset Paper Account";
      paperBalance = PAPER_INITIAL_BALANCE;
      apEnabledByMarket = {};
      openTradesByMarket = {};
      journalsByMarket = {};
      signalsByMarket = {};
      lastSigKeyByMarket = {};
      emergencyStopped = false;
      dailyLossHaltedDay = null;
      saveJSON(KEYS.BALANCE, paperBalance);
      saveJSON(KEYS.AP_ENABLED_MAP, apEnabledByMarket);
      saveJSON(KEYS.OPEN_TRADES_MAP, openTradesByMarket);
      saveJSON(KEYS.JOURNALS_MAP, journalsByMarket);
      saveJSON(KEYS.SIGNALS_MAP, signalsByMarket);
      saveJSON(KEYS.LAST_SIG_MAP, lastSigKeyByMarket);
      renderSignalTab(evaluateSignal(activeMarket, marketState[activeMarket]?.lastPrice ?? NaN));
      renderAutopilotAndStats();
      updateHomeSnapshot();
      showGlobalBanner("gold", "حساب مجازی ریست شد / Paper Reset", "Balance reset to $360.00 · Real mode remains locked.");
    });

    window.addEventListener("resize", () => {
      if (activeTab === "market") renderMainChart();
      if (activeTab === "profile") renderAutopilotAndStats();
    });
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) { startClock(); pollActiveMarket(); }
    });
  }

  // Boot
  initSplash();
  initState();
  syncSettingsUI();
  bindEvents();

  // Legacy log restore removed in v14

  renderMarketSelector();
  renderMarketHeader();
  renderPriceHero();
  renderAlertUI();
  renderAlertHistory();
  renderSignalTab(evaluateSignal(activeMarket, NaN));
  renderMainChart();
  if ($("herang-token-input") && getHerangToken()) $("herang-token-input").value = getHerangToken();
  renderHerangTokenUI();
  renderExchangeConnections();
  renderAutopilotAndStats();
  if (backendUrl) checkBackendHealth(false);
  switchTab("home");
  realAcctTimer = setInterval(refreshRealAccountCard, REAL_ACCOUNT_POLL_MS);
  startClock();

  loadMarketHistory(activeMarket);
  pollActiveMarket();
  pricePollTimer = setInterval(pollActiveMarket, PRICE_POLL_MS);

  refreshTop50();
  top50Timer = setInterval(refreshTop50, TOP50_REFRESH_MS);
})();
