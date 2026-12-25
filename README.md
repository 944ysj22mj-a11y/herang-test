# Herang Trading — هرنگ

A mobile-first, dark obsidian & gold-accented bilingual (Persian & English) real-time XAU/USD trading terminal, signal engine, paper autopilot, risk manager, and trade journal.

> **Safety Notice:** Phase 1 operates strictly with real market prices and **virtual paper funds ($360)**. No exchange API keys or secrets are stored in frontend code or GitHub. **No profit promises** — all statistics are computed strictly from real closed paper trades and signals.

## Features

1. **Live Market (`بازار`)**
   - Live `XAU/USD` gold price fetched every **5 seconds** from `https://api.gold-api.com/price/XAU` with green/red change flash, source label, and Dubai timestamp.
   - Honest market open/closed detection (`بازار بسته / Closed` after 3 identical fetches; no trading or signals while frozen).
   - Real multi-timeframe candlestick chart (`1m` / `5m` / `15m` / `1H`) persisted in `localStorage` with blue `EMA 9`, orange `EMA 21`, trade `Entry`/`TP1`/`SL` overlays, right price axis, and a **RSI 14 panel** directly below.
2. **Signal Engine (`سیگنال`)**
   - One clear strategy: **15m Trend Filter** (`EMA 9` vs `EMA 21`) + **Crossover entry** with **RSI 14 confirmation** (`BUY` RSI 50–70, `SELL` RSI 30–50).
   - Displays `خرید BUY` / `فروش SELL` / `صبر کن WAIT`, Entry, SL, TP1 (`1.5R`), TP2 (`2.5R`), risk/reward ratio, Persian explanation, and **conditions met (`0/3` – `3/3`)** (never fake win probability).
   - Real **Signal History** with live outcomes (`Open` / `Hit TP1` / `Hit TP2` / `Hit SL`) and real closed win rate.
3. **Autopilot (`اتوپایلوت`) — 3 Modes**
   - **Mode 1 — Paper:** Virtual `$360` balance, ON/OFF switch, **Emergency Stop**, max open trades = `1`, configurable risk (`0.25%` / `0.5%` / `1%`), **Max Daily Loss Limit** auto-stop, auto open/close on TP1/SL, live P&L, balance curve, and real stats.
   - **Mode 2 — Bybit Testnet:** Architecture screen & step-by-step Persian guide for creating Bybit Testnet API keys. Keys are **never** stored in the browser; requires a secure HTTPS backend server.
   - **Mode 3 — Real:** Strictly **locked** until Paper journal reaches at least **30 real closed trades** (and requires a secure backend server).
4. **Risk Manager & Alerts (`ریسک و آلارم`)**
   - Position size calculator (Balance, Risk %, Entry, Stop Loss → Lot size, ounces, max loss `$`, TP1/TP2). Rejects missing/equal SL.
   - Price alerts, signal alerts, trade open/close alerts, **loud 5-beep sound test + vibration**, and persistent Alert History log.
5. **Journal & Statistics (`ژورنال`)**
   - Total trades, Win Rate, Profit Factor, Max Drawdown, Weekly (7-day) Summary, Equity Curve canvas, full trade details with Persian entry reason, and **Export CSV** download.
6. **Settings (`تنظیمات`)**
   - Risk %, Max Daily Loss %, Timeframe (`1m`/`5m`/`15m`/`1H`), Language (`FA+EN` / `FA` / `EN`), Clock Format (`24H`/`12H`), Sound ON/OFF, and two-tap **Reset Paper Account**.

## Secure Backend Needed for Testnet / Real Modes

Before connecting Bybit Testnet or Real trading:
- Deploy a dedicated HTTPS backend service (outside GitHub Pages) to hold `BYBIT_TESTNET_KEY` / `BYBIT_TESTNET_SECRET` (or mainnet keys) in environment variables.
- Restrict API keys to **Trade-only** (disable Withdrawals) and apply IP Whitelisting.
- Authenticate requests between this frontend and the backend server with user sessions/2FA.
