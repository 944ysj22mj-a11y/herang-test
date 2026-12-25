# Herang Test — هرنگ

A minimal, mobile-first bilingual (Persian & English) static web app featuring:

- Big Persian title (**هرنگ**) with balanced English & Persian copy
- Live Dubai clock (`Asia/Dubai`, UTC+4) synchronized to wall-clock second boundaries
- Dual dates in English (Gregorian) and Persian (Solar Hijri)
- Live `XAU/USD` gold price fetched every 10 seconds from `https://api.gold-api.com/price/XAU` with Dubai updated timestamp, green/red change indicator compared to the previous fetch, and explicit error state (`خطا در دریافت قیمت / Price fetch error`) on failure
- Market status indicator (`بازار بسته است / Market Closed` when price is unchanged for 3 fetches, `بازار باز است / Market Open` when price moves)
- Real price alert system saved in `localStorage` (`بالاتر از / Above` or `پایین‌تر از / Below`) that plays 5 loud Web Audio beeps, vibrates via `navigator.vibrate`, displays a green/red triggered banner (`آلارم قیمت فعال شد / Price Alert Triggered`), marks the alert triggered so it does not repeat, and includes `حذف آلارم / Delete Alert` and `تست صدا / Test Sound` buttons
- **Real Candlestick Chart (`نمودار طلا / Gold Chart`)** drawn on HiDPI `<canvas>` from real collected 1-minute candles persisted in `localStorage` (no fake/demo candles; shows `در حال جمع‌آوری کندل واقعی / Collecting real candles` with count while `< 5` candles), blue `EMA 9` and orange `EMA 21` lines with legend, auto-scaled right price axis with last-price label, bottom Dubai time labels, and open paper-trade `Entry`, green `TP`, red `SL` lines + `BUY خرید` / `SELL فروش` entry marker
- **Phase 1 Autopilot Paper Trading** (no real exchange, API keys, or real money): ON/OFF switch, red **Emergency Stop**, real 1-minute candle aggregation from 10-second `XAU/USD` fetches, real `EMA 9` / `EMA 21` / `RSI 14` indicators, strict trend crossover entries (`$360` paper balance, `0.5%` risk, `1.5x` TP), auto-close on TP/SL, live P&L, persistent trade journal with reset button, and market-closed guard (`بازار بسته، معامله نمی‌کنم / Market closed, no trading`)
- `24H` / `12H` clock format toggle persisted in `localStorage`
- One working primary button (**ثبت و کپی زمان / Log & Copy Time**) that records the exact Dubai timestamp, increments the persistent counter, copies it to the clipboard, and triggers subtle haptic feedback on supported mobile browsers
- Automatic light & dark mode, iPhone safe-area support, and PWA manifest for Home Screen install

## Files

- `index.html` — Semantic bilingual HTML entry point
- `styles.css` — Responsive mobile-first CSS with warm editorial light/dark palette
- `app.js` — Vanilla JS live Dubai clock, format toggle, clipboard copy, and `localStorage` state
- `manifest.webmanifest` — Web app manifest for iPhone/Android install
- `icon.svg` — Minimal clock icon & favicon

## Deploy

This is a zero-build static site. Push this directory to any GitHub repository and enable **GitHub Pages** (Settings → Pages → Deploy from branch `main`, root `/`), or deploy directly to Netlify, Cloudflare Pages, or Vercel.
