(() => {
  "use strict";

  const TIME_ZONE = "Asia/Dubai";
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

  let use24Hour = true;
  let lastDateKey = "";
  let feedbackTimer = null;
  let tickTimer = null;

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

  formatToggleBtn.addEventListener("click", () => {
    use24Hour = !use24Hour;
    try {
      localStorage.setItem(STORAGE_KEY_FORMAT, use24Hour ? "24" : "12");
    } catch {
      // Ignore storage failure
    }
    updateFormatUI();
    renderClock();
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
    }
  });

  updateFormatUI();
  renderRecord(loadSavedRecord());
  scheduleNextTick();
})();
