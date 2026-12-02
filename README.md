# لبسني | Labbesni — Clothes Store

A production-ready Egyptian clothes store (women + men), modelled exactly on
LORA's structure and flow — homepage + filters + product modal + cart +
account-gated checkout + WhatsApp order confirmation + admin gate — with a
completely different modern theme (black/white + electric-violet/coral
gradient, Cairo typeface), strong CSS animations, and a Google Sheets
database living in Google Drive.

## Run locally

```bash
npm install
cp .env.example .env.local   # fill in values (site works without them — see below)
npm run dev                  # http://localhost:3000
npm run build && npm run start
```

## Environment variables

| Variable | Required | Purpose |
|---|---|---|
| `GOOGLE_SHEETS_ID` | No* | The "لبسني \| Labbesni - Database" spreadsheet ID |
| `GOOGLE_SERVICE_ACCOUNT_EMAIL` | No* | Service account that has edit access to that sheet |
| `GOOGLE_PRIVATE_KEY` | No* | That service account's private key (keep `\n` escapes, one line) |
| `ADMIN_EMAILS` | No | Comma-separated admin emails for `/admin` (server-side only) |
| `NEXT_PUBLIC_WHATSAPP_NUMBER` | No | Order WhatsApp number (default `201040496513`) |
| `NEXT_PUBLIC_FREE_DELIVERY_OVER` | No | Free-delivery threshold in EGP (default `1500`) |

\* Without the three Sheets variables the site runs fully on the bundled
seed data and orders are confirmed through WhatsApp only (the orders API
returns a graceful `savedToSheet: false`).

## Google Sheets database

Workbook: **لبسني | Labbesni - Database**
(`1-1roemtOw4HX_bBYm7KtwJl3vBY0CAo9Sm6pzO153Y8`) with tabs:

- **Products** — `code, name_ar, name_en, category (tops|bottoms|outfits),
  gender (female|male|unisex), tier (standard|premium), price_egp,
  old_price_egp, sizes (S|M|L), colors (أبيض|أسود), image_url,
  description_ar, description_en, orders_count, active`
- **Orders** — one appended row per order placed on the site
- **Customers** — `password_hash` column only, by design (never plain passwords)
- **Settings** — store name, WhatsApp number, free-delivery threshold

How it connects: server API routes only. `GET /api/products` reads the
Products tab with a service-account JWT (results cached 60s) and falls back
to `src/lib/products-seed.ts`. `POST /api/orders` validates the order,
recomputes the total server-side, and appends it to Orders.
Credentials live **only** in environment variables — never in code, never
in the browser.

### Replacing the temporary products

1. Open the Google Sheet → **Products** tab.
2. Edit names/prices, add rows (keep the `C-XXXX` code format and the exact
   column order), set `active` to `FALSE` to hide a product.
3. Put real product photos in Google Drive, paste their URLs into
   `image_url`. The site picks changes up within ~1 minute.
4. Until Sheets credentials are configured on Vercel, mirror the same edits
   in `src/lib/products-seed.ts` (it is the fallback copy of the same 18
   temporary products).

## Security

- **Headers** (`next.config.mjs`, all routes): Content-Security-Policy
  (self-first, `frame-ancestors 'none'`, `object-src 'none'`), HSTS with
  preload, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`,
  `Referrer-Policy: strict-origin-when-cross-origin`, restrictive
  `Permissions-Policy`, `Cross-Origin-Opener-Policy: same-origin`,
  `poweredByHeader` off.
- **API hardening**: per-IP in-memory rate limits on all routes (products
  60/min, orders 10/min, admin check 5/min — swap the Map in
  `src/lib/ratelimit.ts` for Upstash/Vercel KV at scale), strict input
  validation (length caps, Egyptian-mobile and governorate allow-list),
  spreadsheet **formula-injection** neutralisation, and server-side order
  total recomputation (client-sent prices are ignored).
- **Secrets**: env-only; `.env*` is git-ignored (except `.env.example`);
  the `ADMIN_EMAILS` list is checked server-side and never sent to the
  browser; the Sheets service account is used only from server code.
- **Output safety**: React escapes all rendered values by default; no
  `dangerouslySetInnerHTML` anywhere.
- **Dependencies**: Dependabot config in `.github/dependabot.yml` (weekly
  npm updates).
- ⚠️ **Demo auth limitation (honest note)**: v1 accounts are a demo —
  registration/sign-in run in the browser and passwords are stored **only
  as SHA-256 hashes in localStorage** (never plain text, never sent to a
  server). This mirrors a small-store v1 but is **not** production-grade
  authentication. Before scaling, replace it with a real server-side auth
  provider (e.g. Auth.js + database, or Supabase/Firebase Auth) and move
  checkout gating server-side. Likewise, `/admin` verifies email-list
  membership as a gate stub (like LORA) and must sit behind real auth
  before it grants any data access.

## Deployment (GitHub + Vercel)

1. **GitHub**: create an empty repo, then
   `git init && git add . && git commit -m "Labbesni store v1" &&
   git remote add origin <repo-url> && git push -u origin main`.
   (If Muse's GitHub access selection is still pending, finish choosing
   the repo in the GitHub App settings first.)
2. **Vercel**: import the repo, framework preset **Next.js**, then add the
   environment variables from the table above (Production + Preview),
   including `ADMIN_EMAILS` with the real admin email(s).
3. Deploy — every push to `main` redeploys automatically.
4. Create a Google Cloud service account, share the database Sheet with
   its email as Editor, and paste its credentials into the Vercel env vars
   to switch the live site from seed data to the Sheet.
