# Herang Test — هرنگ

A minimal, mobile-first bilingual (Persian & English) static web app featuring:

- Big Persian title (**هرنگ**) with balanced English & Persian copy
- Live Dubai clock (`Asia/Dubai`, UTC+4) synchronized to wall-clock second boundaries
- Dual dates in English (Gregorian) and Persian (Solar Hijri)
- Live `XAU/USD` gold price fetched every 10 seconds from `https://api.gold-api.com/price/XAU` with Dubai updated timestamp, green/red change indicator compared to the previous fetch, and explicit error state (`خطا در دریافت قیمت / Price fetch error`) on failure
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
