# DripGalore: project brief for Claude Code

## What this is
DripGalore is a **demo** streetwear e-commerce site built by Solomon Adepoju as a full-stack
portfolio project for UK junior full-stack developer roles. Nothing is really for sale.
- Live: https://dripgalore.fsdportfolio.com
- Repo: github.com/DamiA0/dripgalore (branch: main)
- Featured on the portfolio site https://fsdportfolio.com (separate repo: DamiA0/FSDPortfolio)

## Working agreement (important)
- Explain what you plan to do and **wait for my approval** before: editing or creating files,
  installing packages, running D1 migrations (especially `--remote`), setting secrets,
  committing, pushing or deploying.
- Before suggesting a push, run `npm run typecheck`, `npm test` and `npm run build`
  (and `npm run test:e2e` if pages or the API changed). Cloudflare's
  build fails on TypeScript errors that `npm run dev` ignores.
- Explain changes in plain English. I'm learning, so say *why*, not just *what*.
- Everything must stay **free**: Cloudflare Workers Free plan only (never Workers Paid), Stripe
  **test mode only**, no paid services or APIs, no card on any account.
- British English in all user-facing text.

## Environment
- Windows + PowerShell, VS Code. Project folder: C:\DripgaloreLTD\dripgalore
- Python is run with `py`, not `python`.
- Node 22+. Local secrets live in `.dev.vars` (git-ignored). Production secrets are set with
  `npx wrangler secret put NAME`.

## Stack
- Front end: Vite + React 19 + TypeScript, react-router-dom (declarative routes in src/App.tsx)
- Back end: one Cloudflare Worker (worker/index.ts) serving /api/*, via @cloudflare/vite-plugin
- Database: Cloudflare D1 `dripgalore` (binding `DB`), SQL migrations in /migrations
- AI help: Workers AI (binding `AI`, model @cf/meta/llama-3.1-8b-instruct-fp8-fast), with
  scripted answers first and AI only as fallback (src/utils/help.ts)
- Payments: Stripe Checkout in TEST mode (secrets STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET;
  code refuses to run without an sk_test_ key)
- PWA: hand-written service worker public/sw.js + public/manifest.webmanifest
  (bump VERSION in sw.js whenever sw.js changes)
- Hosting: Cloudflare Workers static assets + custom domain; auto-deploys on push to main
  (Workers Builds: `npm run build` then `npx wrangler deploy`)

## Key conventions
- All prices are integers in **pence** (4500 = £45.00). Format with formatPrice().
- Products live in D1. The front end loads them once from GET /api/products via
  src/context/ProductsContext.tsx (useProducts()).
- **Never trust prices or product details sent by the browser.** The Worker re-reads them from D1
  (checkout re-prices everything server-side).
- Product photos: src/assets/products/<slug>.webp or <slug>--<colour>.webp, found automatically
  by import.meta.glob in src/data/products.ts. Raw photos go in raw-photos/ (git-ignored) and are
  converted with `py scripts/optimise_photos.py`. Credits go in src/data/credits.ts.
- Basket: src/context/BasketContext.tsx (useReducer + localStorage key "dg-basket").
- Filters, sort and page live in the URL query string (src/utils/catalogue.ts).
- The site must always clearly say it's a demo (DemoBanner, checkout text, Stripe description).

## API endpoints (worker/index.ts)
- GET  /api/health
- GET  /api/products, GET /api/products/:slug
- POST /api/ask: { question, productId? } -> AI answer (product facts looked up in D1)
- POST /api/checkout: { items[] } -> creates pending order in D1 + Stripe Checkout session URL
- GET  /api/checkout/session?session_id=: order for the confirmation page (marks paid if Stripe says paid)
- POST /api/stripe-webhook: checkout.session.completed -> order status 'paid_test'

## Database tables
products, orders (status: pending -> paid_test; user_id = Clerk id or NULL), order_items, ai_usage. See migrations/0001_init.sql.

## Progress
DONE:
- Phase 0–1: Vite/React/TS setup, branding (logo, colours), header/footer/home, demo banner
- Phase 2: product listing with filters, sort, pagination, 1/2/3/4 grid toggle, product photos
- Phase 3–4: product page, basket state, basket page with delivery/free-delivery logic
- Phase 5: help centre, size guide, scripted help drawer
- Phase 6: Cloudflare Worker back end, deploy, custom domain, GitHub auto-deploy, Workers AI help
- Phase 7: D1 database (products API) + Stripe test checkout, orders, webhook
- Phase 8: PWA (manifest, service worker, offline banner, install button, update prompt)
- Phase 9: Tests and CI
  - Vitest + React Testing Library + jsdom unit tests (`npm test`), files next to the code as
    *.test.ts(x); shared fixtures in src/test/fixtures.ts; separate vitest.config.ts
  - Playwright end-to-end + axe WCAG 2.1 AA tests in e2e/ (`npm run test:e2e`), desktop + mobile.
    Locally uses Microsoft Edge (no browser download). /api/checkout and Stripe are mocked.
    The test server sets DG_E2E=1, which turns off remote bindings in vite.config.ts so no
    Cloudflare login is needed (Workers AI then falls back to scripted answers)
  - GitHub Actions .github/workflows/ci.yml: job "check" (typecheck, unit tests, build) and job
    "e2e" (local D1 migrations, Playwright Chromium) on every push/PR to main
  - Dependency note: allowScripts in package.json pins workerd/esbuild versions; after updating
    wrangler run `npm install-scripts approve workerd`

NEXT, starting here:

### Phase 10: Admin area and hardening
Done so far (worker/ is split into index.ts router, admin.ts, auth.ts, usage.ts, validate.ts, shared.ts):
- AI caps: migrations/0003_ai_usage.sql + worker/usage.ts. 20 questions per visitor and 300 per site
  per UTC day; visitor key is a SHA-256 of date + IP (no raw IPs stored); 429 + Retry-After when hit
- Customer API: GET /api/account/orders (signed-in customer's own paid orders)
- Admin API (worker/admin.ts): GET /api/admin/me, GET/POST /api/admin/products,
  PATCH /api/admin/products/:id (partial; active=false hides), GET /api/admin/orders?page=&status=.
  Input checked by worker/validate.ts (unit tested). Colours/sizes live in src/data/options.ts
- Admin sign-in with Clerk (dev instance cool-blowfish-8344): worker/auth.ts verifies the
  "Authorization: Bearer" session token with @clerk/backend authenticateRequest (authorizedParties:
  live site + localhost:5173/5180), then requires a VERIFIED email listed in the ADMIN_EMAILS secret.
  Missing config -> 503, no/invalid token -> 401, not on list -> 403
- Secrets: CLERK_SECRET_KEY, ADMIN_EMAILS (in .dev.vars locally; `npx wrangler secret put` for live).
  Publishable key is public: VITE_CLERK_PUBLISHABLE_KEY in .env (front end) and CLERK_PUBLISHABLE_KEY
  in wrangler.jsonc "vars" (Worker)
- Sign-in pages share one lazy-loaded layout, src/auth/AuthLayout.tsx (ClerkProvider wired to
  react-router), so Clerk's code is only downloaded on /account and /admin:
  - Customer pages (src/pages/account/, shared bits in authShared.tsx): /sign-in (<SignIn>: password,
    "Forgot password?", Google, small lock to /admin), /sign-up (<SignUp>), and /account (signed-in
    account + order history; signed out it redirects to /sign-in). Sign-in and sign-up link to each
    other and keep ?next=checkout (or ?next=profile)
  - /account/profile (ProfilePage.tsx): email (read-only; changed in Clerk's own "Manage account"),
    first name + surname (Clerk fields: "First and last name" must be on in the Clerk dashboard) and an
    optional phone number kept UNVERIFIED in user.unsafeMetadata.phone (Clerk's SMS checks are paid).
    Checks in src/utils/profile.ts (unit tested). /account greets by first name and no longer shows the email
  - /sign-up is OUR form (useSignUp signals API: signUp.password -> verifications.sendEmailCode ->
    verifyEmailCode -> finalize). All required: first name, surname, email, phone, password.
    Google: signUp.sso -> /sso-callback (HandleSSOCallback) -> /account/complete. If Google gives no name,
    /sign-up shows a "Nearly there" step (signUp.update). Names are required in the Clerk dashboard too
  - "Fully made" = isProfileComplete (names + valid phone). Incomplete signed-in accounts are sent to
    /account/complete (RequireComplete / GoOn in authShared.tsx). The Worker (getSignedInCustomer)
    treats them as guests at checkout and returns 403 from /api/account/orders
  - AuthLayout gives Clerk the router's navigator (UNSAFE_NavigationContext), not useNavigate():
    under StrictMode the navigate() Clerk keeps from the first render ignores every call
  - /admin (src/pages/admin/): Products tab (search, toggle New/Visible, add/edit form) and Orders tab.
    Customers can sign in here too but the Worker returns 403 unless their email is in ADMIN_EMAILS
  - Always set forceRedirectUrl on <SignIn>: Clerk's default destination is the homepage
  - Admin login has no sign-up, and a non-admin who signs in there is signed straight back out
    ("That account doesn't have admin access"), using a 10-minute sessionStorage marker
    (dg-admin-signin-attempt). Customers already signed in on /account just see "No access"
- Turnstile bot check on /api/ask (worker/turnstile.ts, src/utils/turnstile.ts): only loaded when a
  question needs the AI; the Worker verifies the one-time token (action "ask") with Cloudflare BEFORE
  the daily caps. Fails closed: no token/secret -> 403/503 and the drawer shows the scripted answer.
  Site key is public (VITE_TURNSTILE_SITE_KEY in .env); secret TURNSTILE_SECRET_KEY. Local dev uses
  Cloudflare's always-pass test keys (1x00000000000000000000AA / 1x0000000000000000000000000000000AA
  in .dev.vars). Automated browsers (Playwright) don't get past the real check on the live site
- Order history (10b): migrations/0004_order_user.sql adds orders.user_id (NULL = guest). /checkout is
  inside AuthLayout; if signed in it sends the Clerk token and the Worker stores the VERIFIED user id
  (auth.ts getSignedInUserId, never throws: guest on any problem). GET /api/account/orders
  (worker/account.ts) returns only that user's paid_test orders; shared item query in worker/orders.ts.
  /sign-in?next=checkout and /sign-up?next=checkout send people back to checkout afterwards (allow-listed, no open redirect)
- Local Playwright runs 3 workers (more swamps a freshly started dev server)
Still to do:
- (none left in Phase 10)

### Phase 11: Presentation (DONE)
- README rewritten: CI badge, screenshots in docs/screenshots/, why I built it, features, stack,
  Mermaid architecture diagram, key decisions, setup, tests, known limitations, next steps.
  .dev.vars.example lists the local secrets (placeholders only; .gitignore has an exception for it)
- Lighthouse mobile (live): 96-97 performance, 100 accessibility/best practices/SEO on home, shop,
  product, basket, help. Fixes: #main min-height (stops the footer jumping), public/robots.txt
- Photo credits: none needed yet (all products use placeholder artwork)
- Project card + case study on fsdportfolio.com (FSDPortfolio repo, data.js; sw.js cache bumped)
