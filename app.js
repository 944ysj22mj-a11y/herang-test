(() => {
  "use strict";

  const TIME_ZONE = "Asia/Dubai";
  const GOLD_API_URL = "https://api.gold-api.com/price/XAU";
  const GOLD_POLL_INTERVAL_MS = 10000;
  const GOLD_FETCH_TIMEOUT_MS = 8000;
  const STORAGE_KEY_FORMAT = "herang_clock_format";
  const STORAGE_KEY_RECORD = "herang_last_record";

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

  let use24Hour = true;
  let lastDateKey = "";
  let feedbackTimer = null;
  let tickTimer = null;

  let previousGoldPrice = null;
  let lastGoldFetchedAt = null;
  let goldPollTimer = null;
  let goldFlashTimer = null;
  let isFetchingGold = false;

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

  function renderGoldSuccess(price, fetchedAt) {
    goldLoadingEl.hidden = true;
    goldErrorWrapEl.hidden = true;
    goldPriceWrapEl.hidden = false;
    goldMetaEl.hidden = false;

    goldPriceEl.textContent = usdPriceFormatter.format(price);

    goldChangeEl.classList.remove("up", "down", "neutral");
    if (previousGoldPrice === null) {
      goldChangeEl.classList.add("neutral");
      goldChangeEl.setAttribute("dir", "rtl");
      goldChangeEl.textContent = "اولین دریافت · Initial fetch";
      flashGoldPrice(null);
    } else {
      const delta = price - previousGoldPrice;
      const pct = previousGoldPrice !== 0 ? (delta / previousGoldPrice) * 100 : 0;

      if (delta > 0) {
        goldChangeEl.classList.add("up");
        goldChangeEl.setAttribute("dir", "ltr");
        goldChangeEl.textContent = `▲ +${formatDeltaAmount(Math.abs(delta))} (+${Math.abs(pct).toFixed(2)}%)`;
        flashGoldPrice("up");
      } else if (delta < 0) {
        goldChangeEl.classList.add("down");
        goldChangeEl.setAttribute("dir", "ltr");
        goldChangeEl.textContent = `▼ -${formatDeltaAmount(Math.abs(delta))} (-${Math.abs(pct).toFixed(2)}%)`;
        flashGoldPrice("down");
      } else {
        goldChangeEl.classList.add("neutral");
        goldChangeEl.setAttribute("dir", "rtl");
        goldChangeEl.textContent = "بدون تغییر · No change";
        flashGoldPrice(null);
      }
    }

    previousGoldPrice = price;
    lastGoldFetchedAt = fetchedAt;
    updateGoldUpdatedTime();
  }

  function renderGoldError() {
    previousGoldPrice = null;
    lastGoldFetchedAt = null;
    goldPriceEl.textContent = "";
    goldChangeEl.textContent = "";
    goldLoadingEl.hidden = true;
    goldPriceWrapEl.hidden = true;
    goldMetaEl.hidden = true;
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

  updateFormatUI();
  renderRecord(loadSavedRecord());
  scheduleNextTick();
  scheduleGoldPolling();
})();
