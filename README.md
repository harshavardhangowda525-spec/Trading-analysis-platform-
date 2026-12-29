# TRADEOS — AI-Powered Trading Intelligence

A mobile-first trading journal and performance-analytics platform for Zerodha traders.
TRADEOS imports executed fills, reconstructs round-trip trades, calculates realized P&L
with a deterministic engine, and reviews trades with evidence-based AI.

> **Analytics only.** TRADEOS never places, modifies or cancels orders. No order endpoint exists.

## Features

| Area | What's implemented |
|---|---|
| **Auth** | Built-in email + password (scrypt), server-side sessions (hashed tokens, HTTP-only cookies), TOTP two-factor (RFC 6238) enforced on every page and API, login lockout after 5 failures |
| **Zerodha (Mode A)** | Official Kite Connect login → server-side `request_token` exchange (SHA-256 checksum) → AES-256-GCM encrypted token, decrypted only on the server. Daily scheduled collection, manual sync, postback-triggered reconciliation, positions reconciliation, reconnect detection (`TokenException`, 06:00 IST expiry), secure disconnect |
| **Historical import (Mode B)** | Zerodha Console tradebook CSV + generic CSV; per-row validation; idempotent (re-imports insert nothing) |
| **Demo (Mode C)** | Deterministic synthetic dataset, clearly labelled and never written to your account |
| **P&L engine** | FIFO round-trip reconstruction: partial fills, scale-in/out, flips through zero, shorts, open positions; estimated vs verified charges; versioned (`fifo-v1`) |
| **Mission Control** | 16 metric cards, equity curve, weekly bars, P&L calendar, win/loss, strategy leaderboard, recent trades, insights, risk score, weekly summary; customizable and persisted widget layout |
| **Journal** | Auto-created per trade; rationale, stop/target, strategy, mistakes, emotion, confidence, tags, notes, screenshots; search and filters; auto vs user data visually separated |
| **Replay** | Lightweight Charts candle replay (1m/5m/15m/30m/1D); the server only sends candles up to the cursor (no future leakage); entry/exit markers, stop/target lines, unrealized P&L, decision notes |
| **Analytics Lab** | Time (day/week/month/weekday/hour/session), instruments, strategy (incl. consistency), behavior (evidence-gated), 9 chart types |
| **TRADEOS Intelligence** | Trade reviews split into verified facts / possible factors / missing info / improvements; accept, reject or correct each item |
| **TRADEOS Coach** | Tool-calling over your data (Groq); all numbers from deterministic tools; grounding check; source trade IDs and periods on every answer |
| **Risk Center** | Configurable limits, daily/weekly budgets, drawdown, risk per trade, concentration, transparent discipline score, informational alerts |
| **Weekly reports** | Calendar-week (never rolling) report in your timezone, PDF download, optional email (Resend) |
| **Notifications** | Trade closed/imported, daily loss exceeded, weekly report, broker disconnected, sync failed, missing journal, AI review ready — all from verified records |
| **Data quality** | Complete / partial / awaiting-verification status, import batches, reconciliation warnings |

## Calculation conventions (documented and tested)

- **Trade** = position goes flat → non-zero → flat for one exchange/symbol/product.
- **Outcome** uses **net** P&L; breakeven when `|net| < ₹1`.
- **Win rate** = wins ÷ (wins + losses) × 100. Breakevens are excluded from the denominator and shown separately (an "incl. BE" rate is also shown).
- **Profit factor** = Σ winning net ÷ |Σ losing net|; `null` with an explanation when there are no losses.
- **Expectancy** = P(win)·avgWin − P(loss)·avgLoss over all closed trades.
- **Reward/risk** only when a valid planned stop exists (stop on the correct side of entry).
- **Drawdown** = peak-to-trough on cumulative **realized** net P&L from starting capital. Mark-to-market is never mixed in.
- **Charges**: estimated from `src/lib/engine/fees.ts` (brokerage per order, STT, exchange txn, SEBI, GST, stamp, DP). Always labelled *Estimated* unless verified costs are supplied.
- A SELL that opens a cash-equity position for CNC (or for UNKNOWN not covered the same day) is treated as a sale of pre-import holdings. It is reported as a warning, never turned into an invented trade.

## File structure

```
src/
  app/
    (app)/            home, journal (daily), trades, journal/trade (?key=), analytics, replay, intelligence,
                      risk, reports, broker, data-quality, settings
    api/              broker/zerodha/{login,callback,sync,disconnect,postback}, cron/sync,
                      import/csv, journal(+attachments), daily, reviews/[key], coach, market/candles,
                      reports/weekly, risk, preferences, notifications, demo
    login/, login/mfa, auth/callback
  components/         ui primitives, shell (sidebar, bottom dock, top bar), charts, home, daily,
                      patterns, dashboard,
                      journal, intelligence, replay, risk, broker, reports, settings
  lib/
    engine/           types, time (IST), fees, reconstruct, metrics, risk, weekly  ← deterministic core
    kite/             read-only Kite client (allowlist), normalize, sync
    ai/               groq, grounding, review(+Service), coach(+Service)
    auth/             password (scrypt), session (cookies), totp (RFC 6238)
    db.ts             Neon serverless client
    data/             workspace (demo/live), pipeline (ingest, atomic rebuild), mappers, range
    import/csv.ts     tradebook parser
    security/crypto.ts AES-256-GCM, checksums, log redaction
  middleware.ts       session refresh, auth gate, MFA, rate limit, CSRF origin check
db/schema.sql         Neon schema
tests/                vitest suites + fixtures       e2e/smoke.mjs (demo) · e2e/live.mjs (real DB, two users, MFA)
```

## Database setup (Neon)

The database is a Neon Postgres project named **tradeos** (`round-poetry-43359288`, AWS Singapore). It contains 28 tables, all listed in `db/schema.sql`. The app talks to it over HTTPS with `@neondatabase/serverless`.

To recreate the schema on a new database, run `db/schema.sql` once (Neon SQL editor or `psql "$DATABASE_URL" -f db/schema.sql`).

To update an existing database, run the newer files in `db/migrations/`. `003_daily_journal.sql` adds the table behind the daily journal. Until it runs, the rest of the app works and the journal page says that it has no storage.

Data isolation is enforced in application code: every query on user-owned tables filters by the authenticated user's id. `e2e/live.mjs` verifies that a second user cannot read or modify the first user's trades, journal, reviews or candles. Screenshots are stored in Postgres (`journal_attachments.data`, max 5 MB, image type verified by magic bytes).

## Environment variables

See `.env.example`.

| Variable | Where it comes from |
|---|---|
| `DATABASE_URL` | Neon → project → Connect (pooled connection string). Server only |
| `TOKEN_ENCRYPTION_KEY` | `openssl rand -base64 32` (encrypts Kite tokens and TOTP secrets) |
| `KITE_API_KEY`, `KITE_API_SECRET` | developers.kite.trade app |
| `CRON_SECRET` | any long random string |
| `GROQ_API_KEY` (optional), `GROQ_MODEL` | console.groq.com. Without a key, the AI uses deterministic summaries |
| `RESEND_API_KEY`, `REPORT_FROM_EMAIL` (optional) | resend.com for weekly emails |
| `NEXT_PUBLIC_APP_URL` | your deployed URL |

Without `DATABASE_URL`, the app runs in demo-only mode.

## Zerodha Kite Connect configuration

1. Create an app at <https://developers.kite.trade>. The free **Personal** plan covers orders, trades, positions and holdings (everything needed to record trades); the paid Connect plan (₹500/month) adds historical candles for replay of real trades.
2. **Redirect URL**: `https://<your-domain>/api/broker/zerodha/callback`
3. **Postback URL** (optional): `https://<your-domain>/api/broker/zerodha/postback`
4. Sign in to TRADEOS → **Broker Connections** → paste the app's API key and secret into **Your Kite Connect app** (stored encrypted per user; `KITE_API_KEY`/`KITE_API_SECRET` env vars remain as a server-wide fallback) → **Connect Zerodha**.
5. Kite logs you out daily (~06:00 IST). The app shows *Reconnection required*, and you reconnect through the official login. OTP is never automated.
6. Kite's `/orders` and `/trades` only cover **today**, so the scheduled sync (Mon–Fri, see Deploy) is what builds history. Import Console tradebooks for older trades.

Kite has no read-only scope, so `src/lib/kite/client.ts` enforces an endpoint allowlist, and tests assert that order endpoints are blocked.

## Run locally

```bash
npm install
```

```bash
cp .env.example .env.local
```

```bash
npm run dev
```

Checks:

```bash
npm run typecheck
```

```bash
npm run lint
```

```bash
npm test
```

```bash
npm run build
```

E2E smoke test (with the app running; needs `npm i -D playwright && npx playwright install chromium` outside this environment):

```bash
BASE_URL=http://localhost:3000 npm run e2e
```

## Deploy (Cloudflare Workers)

The live service is the Cloudflare Worker `tradeos`. [vinext](https://github.com/cloudflare/vinext) builds the Next.js app for Workers. The settings are in `cloudflare.config.ts` and `vite.config.ts`. The Worker runs next to the database (AWS Singapore).

1. Build with the live URL, because `NEXT_PUBLIC_*` values are fixed at build time: `NEXT_PUBLIC_APP_URL=https://<host> npm run build:cloudflare`. To build and deploy in one step, use `npm run deploy:cloudflare` (needs `npx cf auth login` or `CLOUDFLARE_API_TOKEN`).
2. Set these secrets on the Worker: `DATABASE_URL`, `TOKEN_ENCRYPTION_KEY`, `CRON_SECRET`. Optional: `GROQ_API_KEY`, `RESEND_API_KEY`, `REPORT_FROM_EMAIL`, and `KITE_API_KEY` / `KITE_API_SECRET` for a server-wide Kite app. Declare optional ones in `cloudflare.config.ts` too. Each user can also save their own Kite app on the Zerodha page.
3. Point the redirect and postback URLs of the Kite app to the live host. The Zerodha page shows both.
4. Daily collection: a Neon Function (`scheduler`, source in `db/scheduler/index.mjs`) calls `/api/cron/sync` at 13:00, 15:50 and 23:00 IST, Mon-Fri, with `CRON_SECRET`. Its `APP_URL` must be the live URL. Runs are deduplicated in the database (10-minute window), and the app also syncs when you open it (throttled).
5. Changing `TOKEN_ENCRYPTION_KEY` makes saved Kite app secrets, Zerodha sessions and TOTP enrolments unreadable.
6. Backups: Neon keeps point-in-time history (6 h on the free plan). Raw executions are preserved, so analytics can always be rebuilt.
7. To test in the Workers runtime locally, put the secrets in `.dev.vars` (ignored by git), then run `npm run build:cloudflare` and `npm run preview:cloudflare`.

`next build` and `next start` still work for any Node host. Automatic Vercel deployments are turned off in `vercel.json`.

## Security summary

Server-only broker operations · AES-256-GCM encryption of Kite tokens and TOTP secrets · scrypt password hashing · hashed session tokens in HTTP-only, SameSite cookies · TOTP MFA enforced server-side · login lockout and auth rate limits · per-user query scoping (tested with two users) · CSRF origin check · zod input validation · audit log · log redaction · CSP/HSTS/frame-deny headers · secure disconnect (token invalidated and deleted) · no order endpoints. Run `npm audit` for dependency scanning.

## Known limitations

- **The live Zerodha integration has not been tested with real credentials.** The token exchange, sync and postback logic are covered by unit tests with mocked responses only.
- Charges are estimates. There's no contract-note importer yet to fill `verified_costs`.
- Console tradebooks have no product type: same-day round trips are treated as intraday, multi-day as delivery.
- Corporate actions (splits, bonuses) are not adjusted.
- Unrealized P&L for open positions isn't shown (no live price feed).
- No email verification or password-reset email yet (there's no email provider wired to auth). Password reset needs an admin for now.
- Rate limiting is in-memory per instance. Use a shared store (e.g. Upstash) for strict limits.
- Replay decision notes are stored in the browser (localStorage). Demo journal edits are browser-only by design.
- In serverless environments, AI reviews are generated on first view (and queued as `pending` at sync time). There's no separate worker.
- Historical candles need the Kite historical-data add-on. Without it, replay explains why candles are unavailable instead of inventing them.
- `npm audit` flags `postcss` bundled inside Next.js 15 (build-time CSS tooling, 1 high + 1 moderate). The fix needs a major Next.js upgrade, so it is not forced here.
