# سرور امن Herang Trade (Cloudflare Worker)

این پوشه شامل کد **Backend امن** اپلیکیشن هرنگ ترید است تا **هیچ کلید API یا Secret** هرگز داخل فرانت‌اند، مرورگر، `localStorage` یا GitHub ذخیره نشود.

## وضعیت واقعی صرافی‌ها (صادقانه)

| صرافی | وضعیت آداپتور | Testnet واقعی | توضیحات |
|---|---|---|---|
| **Bybit** (`bybit`) | **کامل** (موجودی، پوزیشن، سفارش با SL اجباری، بستن پوزیشن) | ✅ دارد (`api-testnet.bybit.com`) | تنها صرافی فعال برای `/test-order` و `/order` پس از تأیید شرایط قفل |
| **Toobit** (`toobit`) | **فقط خواندن موجودی (Read-Only)** | ❌ ندارد (فقط `orderTest` روی شبکه اصلی) | معامله غیرفعال تا زمانی که تست شود |
| **MEXC** (`mexc`) | **فقط خواندن موجودی Spot v3 (Read-Only)** | ❌ ندارد | API سفارش‌گذاری فیوچرز محدود است؛ معامله غیرفعال |
| **BingX** (`bingx`) | **فقط خواندن موجودی Swap v3 (Read-Only)** | ⚠️ دمو `VST` فقط برای فیوچرز USDT-M (`open-api-vst.bingx.com`) | معامله غیرفعال تا پس از تست |
| **Ourbit** (`ourbit`) | **غیرفعال (صادقانه)** | ❓ نامشخص / مستندات رسمی موجود نیست | مستندات عمومی رسمی REST API و Testnet تأیید نشد؛ هیچ اتصال جعلی ساخته نمی‌شود |

---

## آموزش گام‌به‌گام راه‌اندازی رایگان روی Cloudflare Worker

### گام ۱ — ساخت حساب رایگان Cloudflare
1. به [dash.cloudflare.com/sign-up](https://dash.cloudflare.com/sign-up) بروید و یک حساب رایگان بسازید.
2. ایمیل خود را تأیید کنید (نیازی به کارت بانکی برای پلن رایگان نیست).

### گام ۲ — ساخت و دیپلوی Worker
**روش ساده (با مرورگر):**
1. در داشبورد Cloudflare به **Workers & Pages → Create → Create Worker** بروید.
2. نام دلخواه بگذارید (مثلاً `herang-trade-backend`) و دکمه **Deploy** را بزنید.
3. بهترین راه برای بارگذاری فایل‌های ماژولار (`src/index.js` و پوشه `adapters/`) استفاده از CLI رایگان `wrangler` است:

**روش پیشنهادی (با Wrangler CLI روی کامپیوتر خودتان):**
```bash
cd backend
npm install -g wrangler
wrangler login
wrangler deploy
```
پس از پایان دیپلوی، Cloudflare یک آدرس HTTPS عمومی به شما می‌دهد، مثل:
```
https://herang-trade-backend.<your-subdomain>.workers.dev
```

### گام ۳ — افزودن کلیدهای مخفی (Secrets) فقط داخل Cloudflare
> **هشدار امنیتی:** هرگز کلیدها را داخل `wrangler.toml`، فایل کد، چت یا GitHub ننویسید!

با دستور زیر یا از مسیر **Cloudflare Dashboard → Worker → Settings → Variables and Secrets** کلیدها را به‌صورت **Secret (Encrypted)** اضافه کنید:

```bash
# Bybit Testnet (ابتدا فقط این دو را اضافه کنید!)
npx wrangler secret put BYBIT_TESTNET_API_KEY
npx wrangler secret put BYBIT_TESTNET_API_SECRET

# Bybit Real (فقط بعد از تست کامل در Testnet و ۳۰ معامله مجازی)
npx wrangler secret put BYBIT_API_KEY
npx wrangler secret put BYBIT_API_SECRET

# صرافی‌های Read-Only (اختیاری - فقط برای دیدن موجودی)
npx wrangler secret put TOOBIT_API_KEY
npx wrangler secret put TOOBIT_API_SECRET
npx wrangler secret put MEXC_API_KEY
npx wrangler secret put MEXC_API_SECRET
npx wrangler secret put BINGX_API_KEY
npx wrangler secret put BINGX_API_SECRET
```

### گام ۴ — تنظیم متغیرهای امنیتی (Variables)
در بخش **Variables** در Cloudflare (یا `wrangler.toml`) این مقادیر پیش‌فرض قرار دارند:
- `ALLOWED_ORIGIN`: `"https://944ysj22mj-a11y.github.io"` (محدودکردن CORS فقط به اپ شما)
- `ALLOW_REAL_TRADING`: `"false"` (تا وقتی مطمئن نشده‌اید `false` بماند!)
- `EMERGENCY_STOP`: `"false"` (با تغییر به `"true"` تمام سفارش‌ها فوراً قفل می‌شوند)
- `MAX_RISK_PCT`: `"0.5"` (سقف ریسک هر معامله، حداکثر مجاز سرور `1.0`)
- `DAILY_LOSS_LIMIT_PCT`: `"2.0"` (سقف ضرر روزانه)
- `BINGX_USE_VST`: `"false"` (برای دمو VST روی BingX آن را `"true"` کنید)

*(اختیاری ولی پیشنهادی)* برای ذخیره‌سازی دائمی فلگ `emergencyStop` و `testnetOrderPassed` و ضرر روزانه بین ایزوله‌های Cloudflare:
```bash
npx wrangler kv namespace create HERANG_STATE
```
سپس `id` داده‌شده را در `wrangler.toml` زیر `[[kv_namespaces]]` فعال کرده و دوباره `wrangler deploy` بزنید.

### گام ۵ — ساخت کلید API امن در هر صرافی
- **همیشه:** دسترسی `Trade` فقط در صورت نیاز فعال باشد؛ **Withdraw (برداشت) خاموش** باشد.
- **محدودیت IP:** تا حد ممکن IP Restriction را روشن کنید. (نکته: IP خروجی Cloudflare Workers متغیر است؛ اگر نیاز به IP ثابت دارید از یک VPS ارزان یا پروکسی IP ثابت برای ارسال به صرافی استفاده کنید.)
- **Bybit Testnet:** از `testnet.bybit.com` کلید تست‌نت جداگانه بسازید.

### گام ۶ — اتصال آدرس Worker به اپلیکیشن هرنگ
1. اپلیکیشن هرنگ را باز کنید → **پروفایل → تنظیمات**.
2. **فقط آدرس HTTPS سرور Worker** (مثل `https://herang-trade-backend.xxx.workers.dev`) را در فیلد **Backend URL** وارد کنید. (هرگز کلید API وارد نکنید!)
3. دکمه **تست اتصال / Test Connection** را بزنید.
4. در **صفحه اتصال واقعی** وضعیت صرافی‌ها و موجودی واقعی از سرور نمایش داده می‌شود.

---

## لیست Endpointهای Backend
| مسیر | متد | توضیح |
|---|---|---|
| `/health` | `GET` | سلامت سرور، وضعیت صرافی‌ها، سقف ریسک، فلگ توقف فوری |
| `/balance?exchange=bybit&mode=testnet\|real` | `GET` | دریافت موجودی واقعی از صرافی (`bybit`, `toobit`, `mexc`, `bingx`, `ourbit`) |
| `/positions?exchange=bybit&mode=testnet\|real` | `GET` | دریافت پوزیشن‌های باز (فقط Bybit) |
| `/test-order` | `POST` | ارسال سفارش تستی **فقط روی Bybit Testnet** (با چک SL و ریسک) |
| `/order` | `POST` | سفارش‌گذاری با قفل کامل (SL اجباری، سقف ریسک، سقف ضرر روزانه، حداکثر ۱ معامله باز، `ALLOW_REAL_TRADING=true`) |
| `/close` | `POST` | بستن پوزیشن باز (Reduce-Only، فقط Bybit) |
| `/emergency-stop` | `POST` | فعال/غیرفعال‌سازی توقف فوری روی سرور |

## اجرای تست‌های محلی Worker
```bash
cd backend
npm test
```
