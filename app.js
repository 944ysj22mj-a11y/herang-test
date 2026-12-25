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

  currentAlert = loadSavedAlert();
  setDirectionUI("above");
  renderAlertUI();
  updateFormatUI();
  renderRecord(loadSavedRecord());
  scheduleNextTick();
  scheduleGoldPolling();
})();
