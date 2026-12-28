# Taste Hub — Full-Stack Food Ordering & Table Reservation E-Commerce App

A modern, mobile-friendly, SEO-ready, Vercel-deployable food e-commerce platform built with **HTML, Tailwind CSS, Vanilla JavaScript, Node.js (Express), and SQLite (`sql.js` WebAssembly)**.

## Highlights
- **Theme:** Light mode by default with smooth **Light / Dark toggle** (`localStorage` persisted, zero flash).
- **Custom Brand Identity:** Bespoke **Taste Hub** SVG logo & favicon.
- **Customer Features (All 10):**
  1. Registration, Login, Logout & 6-digit **OTP Verification** (auto-displays demo OTP when SMTP isn't configured)
  2. **Forgot / Reset Password** via OTP
  3. **Profile Management** (edit details, delivery address, change password)
  4. **Food Menu with Categories** (6 categories, 18+ gourmet dishes)
  5. **Search & Filter** (live search, veg/non-veg, spice level, rating, max price, sorting)
  6. **Cart & Wishlist** (DB-persisted, server-side pricing validation)
  7. **Online Payment (Interactive UPI/Card/NetBanking demo gateway) & Cash on Delivery**
  8. **Order History & Live Tracking** (animated 5-stage progress tracker with 12s auto-polling)
  9. **Table Reservation** (date, interactive time slots, party size, seating zones, cancellation)
  10. **Reviews & Ratings** (interactive star picker, Verified Order badge, auto-aggregated rating)
- **Admin Console (All 7):**
  - **Login:** `admin@gmail.com` / `Admin@123` (override via `ADMIN_PASSWORD` env var)
  - Add, Edit & Delete Food Items + manage price, categories & image
  - Manage Offers & Discount Coupons (percent/flat, min order, pause/delete)
  - Manage Orders (status updates propagate straight to customer Live Tracking!)
  - Manage Customers (view spend, suspend/activate)
  - Manage Table Reservations (Pending → Confirmed → Seated → Completed / Cancelled)
  - Sales & Revenue Dashboard (KPI cards, revenue chart, category breakdown, top dishes)
- **Technical SEO & Indexing:**
  - Server-injected `<title>`, `meta description`, `meta keywords`, `canonical`, Open Graph & Twitter Card tags
  - Schema.org **JSON-LD** (`Restaurant`, `WebSite`, `MenuItem` + `AggregateRating`, `BlogPosting`, `BreadcrumbList`)
  - Dynamic `/sitemap.xml` & `/robots.txt` + `/indexnow-key.txt` for Bing/Yandex
  - Google Search Console (`GOOGLE_SITE_VERIFICATION`) & Bing Webmaster (`BING_SITE_VERIFICATION`) env support
  - **3 Technical Engineering Blog Articles** with bespoke images & clean URLs (`/blog/...`)

## Demo Accounts
| Role | Email | Password |
|---|---|---|
| Admin | `admin@gmail.com` | `Admin@123` |
| Customer | `aarav@example.com` | `Taste@123` |

## Run Locally
```bash
npm install
npm run build:css
npm start
```
Open `http://localhost:3000` (Admin Console at `http://localhost:3000/admin`).

## Deploy to Vercel
1. Push this project to GitHub/GitLab.
2. Import it in [Vercel](https://vercel.com/new) — `vercel.json` is already configured.
3. Add Environment Variables (recommended):
   - `JWT_SECRET` — long random string
   - `ADMIN_EMAIL` — `admin@gmail.com`
   - `ADMIN_PASSWORD` — strong password
   - `SITE_URL` — `https://your-project.vercel.app`
   - `GOOGLE_SITE_VERIFICATION` — from Google Search Console
   - `BING_SITE_VERIFICATION` — from Bing Webmaster Tools
4. **Important Vercel SQLite note:** On Vercel serverless functions, the repo filesystem is read-only, so `sql.js` stores the database in `/tmp/tastehub.db` and seeds automatically on cold start. For persistent multi-region production data across cold starts, swap the thin wrapper in `src/db.js` to **Turso (LibSQL)** or **Neon/Supabase Postgres**.

## Google & Bing Indexing Checklist
1. Deploy on a custom domain or Vercel URL with HTTPS.
2. Verify ownership using `GOOGLE_SITE_VERIFICATION` (Google Search Console) and `BING_SITE_VERIFICATION` (Bing Webmaster Tools).
3. Submit `https://your-domain/sitemap.xml` in both consoles.
4. Note: Technical SEO, clean URLs, JSON-LD, Core Web Vitals, and quality blog posts give the site a strong foundation, though organic search rankings normally build over weeks and months rather than being guaranteed within 30 days.
