(() => {
  "use strict";

  const TIME_ZONE = "Asia/Dubai";
  const GOLD_API_URL = "https://api.gold-api.com/price/XAU";
  const GOLD_POLL_INTERVAL_MS = 10000;
  const GOLD_FETCH_TIMEOUT_MS = 8000;
  const MARKET_CLOSED_UNCHANGED_FETCHES = 3;
  const STORAGE_KEY_FORMAT = "herang_clock_format";
  const STORAGE_KEY_RECORD = "herang_last_record";
  const STORAGE_KEY_ALERT = "herang_price_alert";
  const STORAGE_KEY_AP_ENABLED = "herang_ap_enabled";
  const STORAGE_KEY_AP_CANDLES = "herang_ap_candles";
  const STORAGE_KEY_AP_BALANCE = "herang_ap_balance";
  const STORAGE_KEY_AP_OPEN_TRADE = "herang_ap_open_trade";
  const STORAGE_KEY_AP_JOURNAL = "herang_ap_journal";
  const STORAGE_KEY_AP_LAST_SIGNAL = "herang_ap_last_signal_candle";

  const PAPER_INITIAL_BALANCE = 360;
  const PAPER_RISK_PCT = 0.005; // 0.5% risk per trade
  const PAPER_TP_RATIO = 1.5; // 1.5x Stop Loss distance
  const MAX_CANDLES = 120;
  const MAX_JOURNAL_ENTRIES = 100;

  const hoursEl = document.getElementById("clock-hours");
  const minutesEl = document.getElementById("clock-minutes");
  const secondsEl = document.getElementById("clock-seconds");
  const periodEl = document.getElementById("clock-period");
  const colonEl = document.getElementById("clock-colon");
  const dateEnEl = document.getElementById("date-en");
  const dateFaEl = document.getElementById("date-fa");
  const formatToggleBtn = document.getElementById("format-toggle");
  const formatLabelEl = document.getElementById("format-label");
  const captureBtn = document.getElementById("capture-btn");
  const feedbackTextEl = document.getElementById("feedback-text");
  const lastRecordEl = document.getElementById("last-record");
  const recordCountEl = document.getElementById("record-count");
  const recordValueEl = document.getElementById("record-value");

  const goldLoadingEl = document.getElementById("gold-loading");
  const goldPriceWrapEl = document.getElementById("gold-price-wrap");
  const goldPriceEl = document.getElementById("gold-price");
  const goldChangeEl = document.getElementById("gold-change");
  const goldErrorWrapEl = document.getElementById("gold-error-wrap");
  const goldMetaEl = document.getElementById("gold-meta");
  const goldUpdatedTimeEl = document.getElementById("gold-updated-time");
  const marketStatusRowEl = document.getElementById("market-status-row");
  const marketBadgeEl = document.getElementById("market-badge");

  const alertBannerEl = document.getElementById("alert-banner");
  const alertBannerDetailEl = document.getElementById("alert-banner-detail");
  const alertBannerDismissBtn = document.getElementById("alert-banner-dismiss");
  const alertStatusPillEl = document.getElementById("alert-status-pill");
  const alertFormEl = document.getElementById("alert-form");
  const alertTargetInputEl = document.getElementById("alert-target-input");
  const dirAboveBtn = document.getElementById("dir-above-btn");
  const dirBelowBtn = document.getElementById("dir-below-btn");
  const alertValidationEl = document.getElementById("alert-validation");
  const activeAlertPanelEl = document.getElementById("active-alert-panel");
  const activeAlertConditionEl = document.getElementById("active-alert-condition");
  const activeAlertSubEl = document.getElementById("active-alert-sub");
  const deleteAlertBtn = document.getElementById("delete-alert-btn");
  const testSoundBtn = document.getElementById("test-sound-btn");
  const soundFeedbackEl = document.getElementById("sound-feedback");

  const autopilotToggleBtn = document.getElementById("autopilot-toggle");
  const autopilotToggleLabelEl = document.getElementById("autopilot-toggle-label");
  const emergencyStopBtn = document.getElementById("emergency-stop-btn");
  const apSignalBoxEl = document.getElementById("ap-signal-box");
  const apSignalMainEl = document.getElementById("ap-signal-main");
  const apSignalSubEl = document.getElementById("ap-signal-sub");
  const apTrendBadgeEl = document.getElementById("ap-trend-badge");
  const indEma9El = document.getElementById("ind-ema9");
  const indEma21El = document.getElementById("ind-ema21");
  const indRsi14El = document.getElementById("ind-rsi14");
  const apCandleCountEl = document.getElementById("ap-candle-count");
  const apOpenTradeEl = document.getElementById("ap-open-trade");
  const openTradeSideEl = document.getElementById("open-trade-side");
  const openTradePnlEl = document.getElementById("open-trade-pnl");
  const openTradeEntryEl = document.getElementById("open-trade-entry");
  const openTradeSlEl = document.getElementById("open-trade-sl");
  const openTradeTpEl = document.getElementById("open-trade-tp");
  const openTradeMetaEl = document.getElementById("open-trade-meta");
  const paperBalanceEl = document.getElementById("paper-balance");
  const journalCountEl = document.getElementById("journal-count");
  const journalResetBtn = document.getElementById("journal-reset-btn");
  const journalEmptyEl = document.getElementById("journal-empty");
  const journalListEl = document.getElementById("journal-list");

  let use24Hour = true;
  let lastDateKey = "";
  let feedbackTimer = null;
  let tickTimer = null;

  let previousGoldPrice = null;
  let lastGoldFetchedAt = null;
  let unchangedFetchCount = 0;
  let marketStatus = "unknown"; // "unknown" | "checking" | "open" | "closed"
  let goldPollTimer = null;
  let goldFlashTimer = null;
  let isFetchingGold = false;

  let selectedDirection = "above";
  let currentAlert = null;
  let soundFeedbackTimer = null;
  let audioCtx = null;

  let autopilotEnabled = false;
  let emergencyStopped = false;
  let candles = [];
  let paperBalance = PAPER_INITIAL_BALANCE;
  let openTrade = null;
  let journal = [];
  let lastSignalCandleTime = null;
  let resetConfirmTimer = null;
  let resetArmed = false;

  try {
    const savedFormat = localStorage.getItem(STORAGE_KEY_FORMAT);
    if (savedFormat === "12") use24Hour = false;
  } catch {
    // localStorage may be unavailable in restricted contexts
  }

  const timeFormatter24 = new Intl.DateTimeFormat("en-GB", {
    timeZone: TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });

  const timeFormatter12 = new Intl.DateTimeFormat("en-US", {
    timeZone: TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });

  const dateFormatterEn = new Intl.DateTimeFormat("en-GB", {
    timeZone: TIME_ZONE,
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  const dateFormatterFa = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
    timeZone: TIME_ZONE,
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  const isoDateFormatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });

  function getParts(date, use24) {
    const formatter = use24 ? timeFormatter24 : timeFormatter12;
    const parts = formatter.formatToParts(date);
    const map = {};
    for (const part of parts) {
      map[part.type] = part.value;
    }
    return map;
  }

  function renderClock() {
    const now = new Date();
    const parts = getParts(now, use24Hour);

    hoursEl.textContent = parts.hour || "--";
    minutesEl.textContent = parts.minute || "--";
    secondsEl.textContent = parts.second || "--";

    if (use24Hour) {
      periodEl.hidden = true;
      periodEl.textContent = "";
    } else {
      periodEl.hidden = false;
      periodEl.textContent = (parts.dayPeriod || "").toUpperCase();
    }

    colonEl.classList.toggle("dim", now.getSeconds() % 2 === 1);

    const dateKey = isoDateFormatter.format(now);
    if (dateKey !== lastDateKey) {
      lastDateKey = dateKey;
      dateEnEl.textContent = dateFormatterEn.format(now);
      const faParts = {};
      for (const part of dateFormatterFa.formatToParts(now)) {
        faParts[part.type] = part.value;
      }
      dateFaEl.textContent = `${faParts.weekday}، ${faParts.day} ${faParts.month} ${faParts.year}`;
    }
  }

  function scheduleNextTick() {
    if (tickTimer !== null) clearTimeout(tickTimer);
    renderClock();
    const msUntilNextSecond = 1000 - (Date.now() % 1000);
    tickTimer = setTimeout(scheduleNextTick, msUntilNextSecond);
  }

  function updateFormatUI() {
    formatLabelEl.textContent = use24Hour ? "24H" : "12H";
    formatToggleBtn.setAttribute(
      "aria-pressed",
      String(!use24Hour)
    );
  }

  function loadSavedRecord() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_RECORD);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed.count === "number" && typeof parsed.value === "string") {
        return parsed;
      }
    } catch {
      // Ignore corrupt or blocked storage
    }
    return null;
  }

  function renderRecord(record) {
    if (!record) {
      lastRecordEl.hidden = true;
      return;
    }
    recordCountEl.textContent = String(record.count);
    recordValueEl.textContent = record.value;
    lastRecordEl.hidden = false;
  }

  function showFeedback(message) {
    feedbackTextEl.textContent = message;
    feedbackTextEl.classList.add("visible");
    captureBtn.classList.add("confirmed");

    if (feedbackTimer !== null) clearTimeout(feedbackTimer);
    feedbackTimer = setTimeout(() => {
      feedbackTextEl.classList.remove("visible");
      captureBtn.classList.remove("confirmed");
    }, 2400);
  }

  function formatDubaiTimestamp(date) {
    const dayStr = isoDateFormatter.format(date);
    const parts = getParts(date, use24Hour);
    const period = !use24Hour && parts.dayPeriod ? ` ${parts.dayPeriod.toUpperCase()}` : "";
    return `${dayStr} ${parts.hour}:${parts.minute}:${parts.second}${period} (GST, UTC+4)`;
  }

  async function copyToClipboard(text) {
    if (navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch {
        // Fallback below
      }
    }
    try {
      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.setAttribute("readonly", "");
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(textarea);
      return ok;
    } catch {
      return false;
    }
  }

  function triggerSoftFeedback() {
    if (navigator.vibrate) {
      try {
        navigator.vibrate(12);
      } catch {
        // Vibration API unsupported or blocked
      }
    }
  }

  const usdPriceFormatter = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  function formatDeltaAmount(absDelta) {
    const decimals = absDelta > 0 && absDelta < 0.01 ? 4 : 2;
    return `$${absDelta.toLocaleString("en-US", {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    })}`;
  }

  function formatDubaiShortTime(date) {
    const parts = getParts(date, use24Hour);
    const period = !use24Hour && parts.dayPeriod ? ` ${parts.dayPeriod.toUpperCase()}` : "";
    return `${parts.hour}:${parts.minute}:${parts.second}${period}`;
  }

  function updateGoldUpdatedTime() {
    if (lastGoldFetchedAt) {
      goldUpdatedTimeEl.textContent = `${formatDubaiShortTime(lastGoldFetchedAt)} (Dubai)`;
    }
  }

  function flashGoldPrice(direction) {
    goldPriceEl.classList.remove("flash-up", "flash-down");
    if (goldFlashTimer !== null) clearTimeout(goldFlashTimer);
    if (direction === "up" || direction === "down") {
      goldPriceEl.classList.add(direction === "up" ? "flash-up" : "flash-down");
      goldFlashTimer = setTimeout(() => {
        goldPriceEl.classList.remove("flash-up", "flash-down");
      }, 900);
    }
  }

  function renderMarketStatus() {
    if (marketStatus === "unknown") {
      marketStatusRowEl.hidden = true;
      return;
    }

    marketStatusRowEl.hidden = false;
    marketBadgeEl.classList.remove("open", "closed", "checking");

    if (marketStatus === "open") {
      marketBadgeEl.classList.add("open");
      marketBadgeEl.textContent = "بازار باز است / Market Open";
    } else if (marketStatus === "closed") {
      marketBadgeEl.classList.add("closed");
      marketBadgeEl.textContent = "بازار بسته است / Market Closed";
    } else {
      marketBadgeEl.classList.add("checking");
      marketBadgeEl.textContent = `در حال بررسی بازار… · Checking (${unchangedFetchCount}/${MARKET_CLOSED_UNCHANGED_FETCHES})`;
    }
  }

  function ensureAudioContext() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    try {
      if (!audioCtx) {
        audioCtx = new AudioCtx();
      }
      if (audioCtx.state === "suspended") {
        audioCtx.resume().catch(() => {});
      }
      return audioCtx;
    } catch {
      return null;
    }
  }

  function triggerAlertVibration() {
    if (navigator.vibrate) {
      try {
        navigator.vibrate([240, 120, 240, 120, 240, 120, 240, 120, 240]);
        return true;
      } catch {
        return false;
      }
    }
    return false;
  }

  function playAlertBeeps() {
    triggerAlertVibration();
    const ctx = ensureAudioContext();
    if (!ctx) return false;

    try {
      const now = ctx.currentTime + 0.03;
      const beepCount = 5;
      const beepDuration = 0.22;
      const beepGap = 0.16;

      for (let i = 0; i < beepCount; i += 1) {
        const start = now + i * (beepDuration + beepGap);
        const end = start + beepDuration;

        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = "triangle";
        osc.frequency.setValueAtTime(i % 2 === 0 ? 880 : 988, start);

        gain.gain.setValueAtTime(0.001, start);
        gain.gain.exponentialRampToValueAtTime(0.75, start + 0.02);
        gain.gain.setValueAtTime(0.75, end - 0.04);
        gain.gain.exponentialRampToValueAtTime(0.001, end);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(start);
        osc.stop(end + 0.02);
      }
      return true;
    } catch {
      return false;
    }
  }

  function loadSavedAlert() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_ALERT);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (
        parsed &&
        typeof parsed.target === "number" &&
        Number.isFinite(parsed.target) &&
        parsed.target > 0 &&
        (parsed.direction === "above" || parsed.direction === "below")
      ) {
        return {
          target: parsed.target,
          direction: parsed.direction,
          createdAt: typeof parsed.createdAt === "string" ? parsed.createdAt : null,
          triggered: Boolean(parsed.triggered),
          triggeredAt: typeof parsed.triggeredAt === "string" ? parsed.triggeredAt : null,
          triggeredPrice:
            typeof parsed.triggeredPrice === "number" && Number.isFinite(parsed.triggeredPrice)
              ? parsed.triggeredPrice
              : null,
        };
      }
    } catch {
      // Ignore corrupt or blocked storage
    }
    return null;
  }

  function saveAlert(alert) {
    currentAlert = alert;
    try {
      if (alert) {
        localStorage.setItem(STORAGE_KEY_ALERT, JSON.stringify(alert));
      } else {
        localStorage.removeItem(STORAGE_KEY_ALERT);
      }
    } catch {
      // Storage unavailable
    }
  }

  function setDirectionUI(direction) {
    selectedDirection = direction;
    const isAbove = direction === "above";
    dirAboveBtn.classList.toggle("active", isAbove);
    dirAboveBtn.setAttribute("aria-pressed", String(isAbove));
    dirBelowBtn.classList.toggle("active", !isAbove);
    dirBelowBtn.setAttribute("aria-pressed", String(!isAbove));
  }

  function showAlertBanner(alert) {
    if (!alert || !alert.triggered) {
      alertBannerEl.hidden = true;
      return;
    }
    alertBannerEl.classList.remove("above", "below");
    alertBannerEl.classList.add(alert.direction);

    const op = alert.direction === "above" ? "≥" : "≤";
    const trigPriceText =
      alert.triggeredPrice !== null ? usdPriceFormatter.format(alert.triggeredPrice) : "—";
    const targetText = usdPriceFormatter.format(alert.target);
    const timeText = alert.triggeredAt ? formatDubaiShortTime(new Date(alert.triggeredAt)) : "";

    alertBannerDetailEl.textContent = `XAU/USD ${trigPriceText} ${op} ${targetText}${timeText ? ` · ${timeText} (Dubai)` : ""}`;
    alertBannerEl.hidden = false;
  }

  function renderAlertUI() {
    alertStatusPillEl.classList.remove("off", "active", "triggered-above", "triggered-below");

    if (!currentAlert) {
      alertStatusPillEl.classList.add("off");
      alertStatusPillEl.textContent = "غیرفعال · Off";
      alertFormEl.hidden = false;
      activeAlertPanelEl.hidden = true;
      alertBannerEl.hidden = true;
      return;
    }

    alertFormEl.hidden = true;
    activeAlertPanelEl.hidden = false;
    alertValidationEl.hidden = true;

    const dirLabel =
      currentAlert.direction === "above" ? "بالاتر از / Above" : "پایین‌تر از / Below";
    activeAlertConditionEl.textContent = `${dirLabel} ${usdPriceFormatter.format(currentAlert.target)}`;

    activeAlertSubEl.classList.remove("triggered-above", "triggered-below");
    if (currentAlert.triggered) {
      const trigClass =
        currentAlert.direction === "above" ? "triggered-above" : "triggered-below";
      alertStatusPillEl.classList.add(trigClass);
      alertStatusPillEl.textContent = "فعال شد · Triggered";
      activeAlertSubEl.classList.add(trigClass);

      const trigPrice =
        currentAlert.triggeredPrice !== null
          ? usdPriceFormatter.format(currentAlert.triggeredPrice)
          : "";
      const trigTime = currentAlert.triggeredAt
        ? formatDubaiShortTime(new Date(currentAlert.triggeredAt))
        : "";
      activeAlertSubEl.textContent = trigTime
        ? `آلارم قیمت فعال شد در ${trigPrice} · ${trigTime} (Dubai)`
        : `آلارم قیمت فعال شد · Triggered`;
    } else {
      alertStatusPillEl.classList.add("active");
      alertStatusPillEl.textContent = "فعال · Active";
      activeAlertSubEl.textContent = "در حال بررسی هر ۱۰ ثانیه · Monitoring every 10s";
    }
  }

  function checkPriceAlert(price, fetchedAt) {
    if (!currentAlert || currentAlert.triggered) return;

    const crossed =
      currentAlert.direction === "above"
        ? price >= currentAlert.target
        : price <= currentAlert.target;

    if (crossed) {
      const triggeredAlert = {
        ...currentAlert,
        triggered: true,
        triggeredAt: fetchedAt.toISOString(),
        triggeredPrice: price,
      };
      saveAlert(triggeredAlert);
      renderAlertUI();
      showAlertBanner(triggeredAlert);
      playAlertBeeps();
    }
  }

  function showSoundFeedback(message) {
    soundFeedbackEl.textContent = message;
    soundFeedbackEl.hidden = false;
    if (soundFeedbackTimer !== null) clearTimeout(soundFeedbackTimer);
    soundFeedbackTimer = setTimeout(() => {
      soundFeedbackEl.hidden = true;
    }, 3000);
  }

  function renderGoldSuccess(price, fetchedAt) {
    goldLoadingEl.hidden = true;
    goldErrorWrapEl.hidden = true;
    goldPriceWrapEl.hidden = false;
    goldMetaEl.hidden = false;

    goldPriceEl.textContent = usdPriceFormatter.format(price);

    goldChangeEl.classList.remove("up", "down", "neutral");
    if (previousGoldPrice === null) {
      unchangedFetchCount = 1;
      marketStatus = "checking";
      goldChangeEl.classList.add("neutral");
      goldChangeEl.setAttribute("dir", "rtl");
      goldChangeEl.textContent = "اولین دریافت · Initial fetch";
      flashGoldPrice(null);
    } else {
      const delta = price - previousGoldPrice;
      const pct = previousGoldPrice !== 0 ? (delta / previousGoldPrice) * 100 : 0;

      if (delta > 0) {
        unchangedFetchCount = 0;
        marketStatus = "open";
        goldChangeEl.classList.add("up");
        goldChangeEl.setAttribute("dir", "ltr");
        goldChangeEl.textContent = `▲ +${formatDeltaAmount(Math.abs(delta))} (+${Math.abs(pct).toFixed(2)}%)`;
        flashGoldPrice("up");
      } else if (delta < 0) {
        unchangedFetchCount = 0;
        marketStatus = "open";
        goldChangeEl.classList.add("down");
        goldChangeEl.setAttribute("dir", "ltr");
        goldChangeEl.textContent = `▼ -${formatDeltaAmount(Math.abs(delta))} (-${Math.abs(pct).toFixed(2)}%)`;
        flashGoldPrice("down");
      } else {
        unchangedFetchCount += 1;
        marketStatus = unchangedFetchCount >= MARKET_CLOSED_UNCHANGED_FETCHES ? "closed" : "checking";
        goldChangeEl.classList.add("neutral");
        goldChangeEl.setAttribute("dir", "rtl");
        goldChangeEl.textContent = "بدون تغییر · No change";
        flashGoldPrice(null);
      }
    }

    previousGoldPrice = price;
    lastGoldFetchedAt = fetchedAt;
    updateGoldUpdatedTime();
    renderMarketStatus();
    checkPriceAlert(price, fetchedAt);
    handleAutopilotPriceUpdate(price, fetchedAt);
  }

  function renderGoldError() {
    previousGoldPrice = null;
    lastGoldFetchedAt = null;
    unchangedFetchCount = 0;
    marketStatus = "unknown";
    goldPriceEl.textContent = "";
    goldChangeEl.textContent = "";
    goldLoadingEl.hidden = true;
    goldPriceWrapEl.hidden = true;
    goldMetaEl.hidden = true;
    marketStatusRowEl.hidden = true;
    goldErrorWrapEl.hidden = false;
    renderAutopilotUI(computeIndicators(), null, {
      mode: "wait",
      main: "خطا در دریافت قیمت / Price fetch error",
      sub: "تا دریافت قیمت جدید، معامله‌ای باز نمی‌شود · Waiting for live price",
    });
  }

  /* -------------------------------------------------------------------------- */
  /* Phase 1: Autopilot Paper Trading (Trend Only — NO real exchange/keys)      */
  /* -------------------------------------------------------------------------- */

  function safeStorageGetJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return parsed ?? fallback;
    } catch {
      return fallback;
    }
  }

  function safeStorageSetJSON(key, value) {
    try {
      if (value === null || value === undefined) {
        localStorage.removeItem(key);
      } else {
        localStorage.setItem(key, JSON.stringify(value));
      }
    } catch {
      // Ignore storage quota/availability errors
    }
  }

  function loadAutopilotState() {
    try {
      autopilotEnabled = localStorage.getItem(STORAGE_KEY_AP_ENABLED) === "1";
    } catch {
      autopilotEnabled = false;
    }

    const savedCandles = safeStorageGetJSON(STORAGE_KEY_AP_CANDLES, []);
    candles = Array.isArray(savedCandles)
      ? savedCandles
          .filter(
            (c) =>
              c &&
              typeof c.t === "number" &&
              Number.isFinite(c.o) &&
              Number.isFinite(c.h) &&
              Number.isFinite(c.l) &&
              Number.isFinite(c.c)
          )
          .slice(-MAX_CANDLES)
      : [];

    const savedBalance = safeStorageGetJSON(STORAGE_KEY_AP_BALANCE, PAPER_INITIAL_BALANCE);
    paperBalance =
      typeof savedBalance === "number" && Number.isFinite(savedBalance) && savedBalance >= 0
        ? Math.round(savedBalance * 100) / 100
        : PAPER_INITIAL_BALANCE;

    const savedOpen = safeStorageGetJSON(STORAGE_KEY_AP_OPEN_TRADE, null);
    openTrade =
      savedOpen &&
      (savedOpen.side === "BUY" || savedOpen.side === "SELL") &&
      Number.isFinite(savedOpen.entry) &&
      Number.isFinite(savedOpen.sl) &&
      Number.isFinite(savedOpen.tp) &&
      Number.isFinite(savedOpen.units)
        ? savedOpen
        : null;

    const savedJournal = safeStorageGetJSON(STORAGE_KEY_AP_JOURNAL, []);
    journal = Array.isArray(savedJournal) ? savedJournal.slice(0, MAX_JOURNAL_ENTRIES) : [];

    const savedLastSig = safeStorageGetJSON(STORAGE_KEY_AP_LAST_SIGNAL, null);
    lastSignalCandleTime = typeof savedLastSig === "number" ? savedLastSig : null;
  }

  function saveAutopilotEnabled() {
    try {
      localStorage.setItem(STORAGE_KEY_AP_ENABLED, autopilotEnabled ? "1" : "0");
    } catch {
      // Ignore storage error
    }
  }

  function recordRealCandle(price, fetchedAt) {
    const bucket = Math.floor(fetchedAt.getTime() / 60000) * 60000;
    const last = candles[candles.length - 1];

    if (!last || last.t !== bucket) {
      candles.push({
        t: bucket,
        o: price,
        h: price,
        l: price,
        c: price,
        ticks: 1,
      });
      if (candles.length > MAX_CANDLES) {
        candles = candles.slice(-MAX_CANDLES);
      }
    } else {
      last.h = Math.max(last.h, price);
      last.l = Math.min(last.l, price);
      last.c = price;
      last.ticks = (last.ticks || 1) + 1;
    }

    safeStorageSetJSON(STORAGE_KEY_AP_CANDLES, candles);
  }

  function computeEMASeries(closes, period) {
    const result = new Array(closes.length).fill(null);
    if (closes.length < period) return result;

    let sum = 0;
    for (let i = 0; i < period; i += 1) {
      sum += closes[i];
    }
    let ema = sum / period;
    result[period - 1] = ema;

    const k = 2 / (period + 1);
    for (let i = period; i < closes.length; i += 1) {
      ema = closes[i] * k + ema * (1 - k);
      result[i] = ema;
    }
    return result;
  }

  function computeLatestRSI(closes, period = 14) {
    if (closes.length < period + 1) return null;

    let gainSum = 0;
    let lossSum = 0;
    for (let i = 1; i <= period; i += 1) {
      const diff = closes[i] - closes[i - 1];
      if (diff >= 0) gainSum += diff;
      else lossSum += Math.abs(diff);
    }

    let avgGain = gainSum / period;
    let avgLoss = lossSum / period;

    for (let i = period + 1; i < closes.length; i += 1) {
      const diff = closes[i] - closes[i - 1];
      const gain = diff >= 0 ? diff : 0;
      const loss = diff < 0 ? Math.abs(diff) : 0;
      avgGain = (avgGain * (period - 1) + gain) / period;
      avgLoss = (avgLoss * (period - 1) + loss) / period;
    }

    if (avgGain === 0 && avgLoss === 0) return 50; // Completely flat prices
    if (avgLoss === 0) return 100;
    const rs = avgGain / avgLoss;
    return 100 - 100 / (1 + rs);
  }

  function computeIndicators() {
    const closes = candles.map((c) => c.c);
    const ema9Series = computeEMASeries(closes, 9);
    const ema21Series = computeEMASeries(closes, 21);
    const rsi14 = computeLatestRSI(closes, 14);
    const len = closes.length;

    const ema9 = len >= 9 ? ema9Series[len - 1] : null;
    const prevEma9 = len >= 10 ? ema9Series[len - 2] : null;
    const ema21 = len >= 21 ? ema21Series[len - 1] : null;
    const prevEma21 = len >= 22 ? ema21Series[len - 2] : null;

    let trend = "none"; // "up" | "down" | "none"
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
      trend,
    };
  }

  function formatSignedUSD(amount) {
    const rounded = Math.round(amount * 100) / 100;
    const sign = rounded >= 0 ? "+" : "-";
    return `${sign}${usdPriceFormatter.format(Math.abs(rounded))}`;
  }

  function calculateStopDistance(price) {
    const sample = candles.slice(-14);
    let rangeSum = 0;
    for (const c of sample) {
      rangeSum += Math.max(0, c.h - c.l);
    }
    const avgRange = sample.length > 0 ? rangeSum / sample.length : 0;
    const minDist = price * 0.0015; // 0.15% floor (~$5.45 on $3,637 gold)
    return Math.round(Math.max(minDist, avgRange * 1.5) * 100) / 100;
  }

  function openPaperTrade(side, price, fetchedAt) {
    const riskAmount = Math.round(paperBalance * PAPER_RISK_PCT * 100) / 100;
    const slDist = calculateStopDistance(price);
    const tpDist = Math.round(slDist * PAPER_TP_RATIO * 100) / 100;
    const units = riskAmount / slDist;

    const sl = side === "BUY" ? price - slDist : price + slDist;
    const tp = side === "BUY" ? price + tpDist : price - tpDist;

    openTrade = {
      id: Date.now(),
      side,
      entry: Math.round(price * 100) / 100,
      sl: Math.round(sl * 100) / 100,
      tp: Math.round(tp * 100) / 100,
      units,
      riskAmount,
      openedAt: fetchedAt.toISOString(),
    };

    const currentCandle = candles[candles.length - 1];
    if (currentCandle) {
      lastSignalCandleTime = currentCandle.t;
      safeStorageSetJSON(STORAGE_KEY_AP_LAST_SIGNAL, lastSignalCandleTime);
    }

    safeStorageSetJSON(STORAGE_KEY_AP_OPEN_TRADE, openTrade);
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
      pnl,
      reason,
      closedAt: closedAt.toISOString(),
      balanceAfter: paperBalance,
    });
    if (journal.length > MAX_JOURNAL_ENTRIES) {
      journal = journal.slice(0, MAX_JOURNAL_ENTRIES);
    }

    openTrade = null;
    safeStorageSetJSON(STORAGE_KEY_AP_OPEN_TRADE, null);
    safeStorageSetJSON(STORAGE_KEY_AP_BALANCE, paperBalance);
    safeStorageSetJSON(STORAGE_KEY_AP_JOURNAL, journal);
  }

  function renderJournalUI() {
    paperBalanceEl.textContent = usdPriceFormatter.format(paperBalance);
    journalCountEl.textContent = `(${journal.length})`;

    if (journal.length === 0) {
      journalEmptyEl.hidden = false;
      journalListEl.hidden = true;
      journalListEl.textContent = "";
      return;
    }

    journalEmptyEl.hidden = true;
    journalListEl.hidden = false;
    journalListEl.textContent = "";

    for (const item of journal) {
      const li = document.createElement("li");
      li.className = "ap-journal-item";

      const top = document.createElement("div");
      top.className = "ap-j-top";

      const sideSpan = document.createElement("span");
      sideSpan.className = `ap-j-side ${item.side === "BUY" ? "buy" : "sell"}`;
      sideSpan.setAttribute("dir", "ltr");
      sideSpan.textContent = `${item.side} · ${item.reason || "Closed"}`;

      const pnlSpan = document.createElement("span");
      pnlSpan.className = `ap-j-pnl ${item.pnl >= 0 ? "pos" : "neg"}`;
      pnlSpan.setAttribute("dir", "ltr");
      pnlSpan.textContent = formatSignedUSD(item.pnl);

      top.appendChild(sideSpan);
      top.appendChild(pnlSpan);

      const bottom = document.createElement("div");
      bottom.className = "ap-j-bottom";

      const pricesSpan = document.createElement("span");
      pricesSpan.setAttribute("dir", "ltr");
      pricesSpan.textContent = `${usdPriceFormatter.format(item.entry)} → ${usdPriceFormatter.format(item.exit)}`;

      const timeSpan = document.createElement("span");
      timeSpan.setAttribute("dir", "ltr");
      timeSpan.textContent = item.closedAt ? formatDubaiShortTime(new Date(item.closedAt)) : "";

      bottom.appendChild(pricesSpan);
      bottom.appendChild(timeSpan);

      li.appendChild(top);
      li.appendChild(bottom);
      journalListEl.appendChild(li);
    }
  }

  function renderOpenTradeUI(currentPrice) {
    if (!openTrade) {
      apOpenTradeEl.hidden = true;
      return;
    }

    apOpenTradeEl.hidden = false;
    openTradeSideEl.className = `ap-side-badge ${openTrade.side === "BUY" ? "buy" : "sell"}`;
    openTradeSideEl.textContent = openTrade.side === "BUY" ? "BUY / خرید" : "SELL / فروش";

    openTradeEntryEl.textContent = usdPriceFormatter.format(openTrade.entry);
    openTradeSlEl.textContent = usdPriceFormatter.format(openTrade.sl);
    openTradeTpEl.textContent = usdPriceFormatter.format(openTrade.tp);
    openTradeMetaEl.textContent = `Risk: ${usdPriceFormatter.format(openTrade.riskAmount)} (0.5%) · Size: ${openTrade.units.toFixed(3)} oz`;

    if (typeof currentPrice === "number" && Number.isFinite(currentPrice)) {
      const livePnl =
        openTrade.side === "BUY"
          ? (currentPrice - openTrade.entry) * openTrade.units
          : (openTrade.entry - currentPrice) * openTrade.units;
      openTradePnlEl.className = `ap-open-pnl ${livePnl >= 0 ? "pos" : "neg"}`;
      openTradePnlEl.textContent = formatSignedUSD(livePnl);
    } else {
      openTradePnlEl.className = "ap-open-pnl";
      openTradePnlEl.textContent = "--";
    }
  }

  function renderAutopilotUI(ind, currentPrice, signal) {
    autopilotToggleBtn.setAttribute("aria-checked", String(autopilotEnabled));
    autopilotToggleLabelEl.textContent = autopilotEnabled ? "ON" : "OFF";

    indEma9El.textContent = ind.ema9 !== null ? usdPriceFormatter.format(ind.ema9) : `(${ind.count}/9)`;
    indEma21El.textContent = ind.ema21 !== null ? usdPriceFormatter.format(ind.ema21) : `(${ind.count}/21)`;
    indRsi14El.textContent = ind.rsi14 !== null ? ind.rsi14.toFixed(1) : `(${ind.count}/15)`;
    apCandleCountEl.textContent = `کندل ۱ دقیقه‌ای واقعی · Real 1m candles: ${ind.count} / 22`;

    apTrendBadgeEl.classList.remove("up", "down", "none");
    if (ind.trend === "up") {
      apTrendBadgeEl.classList.add("up");
      apTrendBadgeEl.textContent = "روند صعودی / Uptrend";
    } else if (ind.trend === "down") {
      apTrendBadgeEl.classList.add("down");
      apTrendBadgeEl.textContent = "روند نزولی / Downtrend";
    } else {
      apTrendBadgeEl.classList.add("none");
      apTrendBadgeEl.textContent = "بدون روند / No Trend";
    }

    apSignalBoxEl.className = `ap-signal-box ${signal.mode}`;
    apSignalMainEl.textContent = signal.main;
    apSignalSubEl.textContent = signal.sub;

    renderOpenTradeUI(currentPrice);
    renderJournalUI();
  }

  function evaluateAutopilotSignal(ind) {
    if (emergencyStopped) {
      return {
        mode: "stopped",
        main: "توقف فوری فعال شد / Emergency Stop",
        sub: "اتوپایلوت خاموش است · Autopilot stopped safely",
      };
    }

    if (marketStatus === "closed") {
      return {
        mode: "closed",
        main: "بازار بسته، معامله نمی‌کنم / Market closed, no trading",
        sub: "قیمت ثابت است · Price frozen — no trades opened",
      };
    }

    if (!autopilotEnabled) {
      return {
        mode: "wait",
        main: "اتوپایلوت خاموش است / Autopilot Off",
        sub: "برای شروع پایش مجازی روشن کنید · Turn ON to monitor paper strategy",
      };
    }

    if (openTrade) {
      return {
        mode: openTrade.side === "BUY" ? "buy" : "sell",
        main: openTrade.side === "BUY" ? "معامله خرید باز / Open BUY" : "معامله فروش باز / Open SELL",
        sub: "در انتظار حد سود یا حد ضرر · Monitoring TP / SL",
      };
    }

    if (marketStatus !== "open") {
      return {
        mode: "wait",
        main: "صبر کن / Wait",
        sub: "در حال بررسی باز بودن بازار · Waiting for live price movement",
      };
    }

    if (ind.ema9 === null || ind.ema21 === null || ind.prevEma9 === null || ind.prevEma21 === null || ind.rsi14 === null) {
      return {
        mode: "wait",
        main: "صبر کن / Wait",
        sub: `نیاز به حداقل ۲۲ کندل واقعی (${ind.count}/22) · Building real 1m candles`,
      };
    }

    return {
      mode: "wait",
      main: "صبر کن / Wait",
      sub: "بدون تقاطع معتبر EMA و RSI · Waiting for clear crossover",
    };
  }

  function handleAutopilotPriceUpdate(price, fetchedAt) {
    recordRealCandle(price, fetchedAt);

    // 1. Auto-close open paper trade on TP/SL hit
    if (openTrade) {
      if (openTrade.side === "BUY") {
        if (price >= openTrade.tp) closePaperTrade(price, "TP", fetchedAt);
        else if (price <= openTrade.sl) closePaperTrade(price, "SL", fetchedAt);
      } else {
        if (price <= openTrade.tp) closePaperTrade(price, "TP", fetchedAt);
        else if (price >= openTrade.sl) closePaperTrade(price, "SL", fetchedAt);
      }
    }

    const ind = computeIndicators();

    // 2. Open new paper trade ONLY on strict trend crossover + RSI + open market
    if (
      autopilotEnabled &&
      !emergencyStopped &&
      !openTrade &&
      marketStatus === "open" &&
      ind.ema9 !== null &&
      ind.ema21 !== null &&
      ind.prevEma9 !== null &&
      ind.prevEma21 !== null &&
      ind.rsi14 !== null
    ) {
      const currentCandle = candles[candles.length - 1];
      const candleTime = currentCandle ? currentCandle.t : null;

      if (candleTime !== null && candleTime !== lastSignalCandleTime) {
        const crossedUp = ind.prevEma9 <= ind.prevEma21 && ind.ema9 > ind.ema21;
        const crossedDown = ind.prevEma9 >= ind.prevEma21 && ind.ema9 < ind.ema21;

        if (crossedUp && ind.rsi14 >= 50 && ind.rsi14 <= 70) {
          openPaperTrade("BUY", price, fetchedAt);
        } else if (crossedDown && ind.rsi14 >= 30 && ind.rsi14 <= 50) {
          openPaperTrade("SELL", price, fetchedAt);
        }
      }
    }

    const signal = evaluateAutopilotSignal(ind);
    renderAutopilotUI(ind, price, signal);
  }

  async function fetchGoldPrice() {
    if (isFetchingGold) return;
    isFetchingGold = true;

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), GOLD_FETCH_TIMEOUT_MS);

    try {
      const response = await fetch(GOLD_API_URL, {
        cache: "no-store",
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const data = await response.json();
      const numericPrice = typeof data?.price === "number" ? data.price : Number.NaN;
      if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
        throw new Error("Invalid gold price payload");
      }

      renderGoldSuccess(numericPrice, new Date());
    } catch {
      renderGoldError();
    } finally {
      clearTimeout(timeoutId);
      isFetchingGold = false;
    }
  }

  function scheduleGoldPolling() {
    if (goldPollTimer !== null) clearInterval(goldPollTimer);
    fetchGoldPrice();
    goldPollTimer = setInterval(fetchGoldPrice, GOLD_POLL_INTERVAL_MS);
  }

  autopilotToggleBtn.addEventListener("click", () => {
    autopilotEnabled = !autopilotEnabled;
    if (autopilotEnabled) {
      emergencyStopped = false;
    }
    saveAutopilotEnabled();
    const ind = computeIndicators();
    renderAutopilotUI(ind, previousGoldPrice, evaluateAutopilotSignal(ind));
  });

  emergencyStopBtn.addEventListener("click", () => {
    autopilotEnabled = false;
    emergencyStopped = true;
    saveAutopilotEnabled();

    if (openTrade) {
      const exitPrice =
        typeof previousGoldPrice === "number" && Number.isFinite(previousGoldPrice)
          ? previousGoldPrice
          : openTrade.entry;
      closePaperTrade(exitPrice, "Emergency Stop", new Date());
    }

    const ind = computeIndicators();
    renderAutopilotUI(ind, previousGoldPrice, evaluateAutopilotSignal(ind));
  });

  journalResetBtn.addEventListener("click", () => {
    if (!resetArmed) {
      resetArmed = true;
      journalResetBtn.classList.add("confirm");
      journalResetBtn.textContent = "تأیید؟ / Confirm?";
      if (resetConfirmTimer !== null) clearTimeout(resetConfirmTimer);
      resetConfirmTimer = setTimeout(() => {
        resetArmed = false;
        journalResetBtn.classList.remove("confirm");
        journalResetBtn.textContent = "ریست / Reset";
      }, 4000);
      return;
    }

    if (resetConfirmTimer !== null) clearTimeout(resetConfirmTimer);
    resetArmed = false;
    journalResetBtn.classList.remove("confirm");
    journalResetBtn.textContent = "ریست / Reset";

    paperBalance = PAPER_INITIAL_BALANCE;
    journal = [];
    openTrade = null;
    candles = [];
    lastSignalCandleTime = null;
    emergencyStopped = false;

    safeStorageSetJSON(STORAGE_KEY_AP_BALANCE, paperBalance);
    safeStorageSetJSON(STORAGE_KEY_AP_JOURNAL, journal);
    safeStorageSetJSON(STORAGE_KEY_AP_OPEN_TRADE, null);
    safeStorageSetJSON(STORAGE_KEY_AP_CANDLES, []);
    safeStorageSetJSON(STORAGE_KEY_AP_LAST_SIGNAL, null);

    const ind = computeIndicators();
    renderAutopilotUI(ind, previousGoldPrice, evaluateAutopilotSignal(ind));
  });

  dirAboveBtn.addEventListener("click", () => setDirectionUI("above"));
  dirBelowBtn.addEventListener("click", () => setDirectionUI("below"));

  alertFormEl.addEventListener("submit", (event) => {
    event.preventDefault();
    const rawValue = alertTargetInputEl.value.trim();
    const numericTarget = Number.parseFloat(rawValue);

    if (!rawValue || !Number.isFinite(numericTarget) || numericTarget <= 0) {
      alertValidationEl.textContent = "لطفاً قیمت معتبر وارد کنید · Enter a valid price";
      alertValidationEl.hidden = false;
      alertTargetInputEl.focus();
      return;
    }

    // Unlock audio context during user gesture for iOS Safari
    ensureAudioContext();
    alertValidationEl.hidden = true;

    const nextAlert = {
      target: Math.round(numericTarget * 100) / 100,
      direction: selectedDirection,
      createdAt: new Date().toISOString(),
      triggered: false,
      triggeredAt: null,
      triggeredPrice: null,
    };

    saveAlert(nextAlert);
    alertBannerEl.hidden = true;
    alertTargetInputEl.value = "";
    renderAlertUI();
  });

  deleteAlertBtn.addEventListener("click", () => {
    saveAlert(null);
    renderAlertUI();
  });

  alertBannerDismissBtn.addEventListener("click", () => {
    alertBannerEl.hidden = true;
  });

  testSoundBtn.addEventListener("click", () => {
    const played = playAlertBeeps();
    if (played) {
      showSoundFeedback("پخش ۵ بوق تست و ویبره · Playing 5 beeps & vibrate");
    } else {
      showSoundFeedback("تست صدا و ویبره ارسال شد · Sound & vibration test sent");
    }
  });

  formatToggleBtn.addEventListener("click", () => {
    use24Hour = !use24Hour;
    try {
      localStorage.setItem(STORAGE_KEY_FORMAT, use24Hour ? "24" : "12");
    } catch {
      // Ignore storage failure
    }
    updateFormatUI();
    renderClock();
    updateGoldUpdatedTime();
    renderAlertUI();
    renderJournalUI();
    if (currentAlert && currentAlert.triggered && !alertBannerEl.hidden) {
      showAlertBanner(currentAlert);
    }
  });

  captureBtn.addEventListener("click", async () => {
    const now = new Date();
    const formatted = formatDubaiTimestamp(now);
    const prev = loadSavedRecord();
    const nextRecord = {
      count: prev ? prev.count + 1 : 1,
      value: formatted,
    };

    try {
      localStorage.setItem(STORAGE_KEY_RECORD, JSON.stringify(nextRecord));
    } catch {
      // Storage unavailable; still show in UI
    }

    renderRecord(nextRecord);
    triggerSoftFeedback();

    const copied = await copyToClipboard(`هرنگ · ${formatted}`);
    if (copied) {
      showFeedback(`ثبت و کپی شد · Copied to clipboard`);
    } else {
      showFeedback(`زمان ثبت شد · Timestamp recorded`);
    }
  });

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) {
      scheduleNextTick();
      scheduleGoldPolling();
    }
  });

  loadAutopilotState();
  const initialInd = computeIndicators();
  renderAutopilotUI(initialInd, null, evaluateAutopilotSignal(initialInd));

  currentAlert = loadSavedAlert();
  setDirectionUI("above");
  renderAlertUI();
  updateFormatUI();
  renderRecord(loadSavedRecord());
  scheduleNextTick();
  scheduleGoldPolling();
})();
