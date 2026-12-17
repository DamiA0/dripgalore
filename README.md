# DripGalore

[![CI](https://github.com/DamiA0/dripgalore/actions/workflows/ci.yml/badge.svg)](https://github.com/DamiA0/dripgalore/actions/workflows/ci.yml)

**A demo streetwear shop built as a full-stack portfolio project.** Nothing is really for sale:
checkout runs on Stripe in test mode, and the site says so on every page.

**Live site:** https://dripgalore.fsdportfolio.com · **Portfolio:** https://fsdportfolio.com

![DripGalore home page](docs/screenshots/home.jpg)

## Why I built it

I wanted one project that shows the whole job of a junior full-stack developer, not just a
front end: a real database, an API that doesn't trust the browser, payments, sign-in with an
admin area, automated tests, accessibility, and deployment, all running on free tiers. A shop is
a good fit because every one of those pieces has an obvious, real-world reason to exist.

## Features

**Shopping**
- Product listing for men, women and accessories, with filters (category, size, colour, price),
  sorting, pagination and a 1/2/3/4-column grid. Filters live in the URL, so any view can be shared
- Product pages with colour and size choice, and a basket saved in the browser
- Free delivery over £50, worked out the same way in the browser and on the server
- Stripe Checkout (test mode) with a confirmation page and a webhook that marks orders as paid
- Customer accounts: sign in with email and password or Google, and see your past orders

**Help**
- Help centre, size guide and a help drawer that answers common questions instantly from scripted
  answers, and falls back to AI (Cloudflare Workers AI) for everything else
- AI protected by Cloudflare Turnstile (an invisible bot check) and daily caps: 20 questions per
  visitor and 300 for the whole site, so the free allowance can't be used up

**Admin** (owner only)
- Add, edit, hide and feature products; view and filter orders
- Only verified emails on an allow-list get in. Anyone else who signs in on the admin login is
  signed straight back out

**Quality**
- Installable app (PWA) that keeps working offline for pages you've visited
- Accessible: tested against WCAG 2.1 AA with axe on every key page
- Lighthouse (mobile): 96–97 performance and 100 for accessibility, best practices and SEO

| Shop | Product |
|---|---|
| ![Shop page with filters](docs/screenshots/shop.jpg) | ![Product page](docs/screenshots/product.jpg) |
| **Help drawer** | **Admin** |
| ![Help drawer answering a question](docs/screenshots/help.jpg) | ![Admin products table](docs/screenshots/admin.jpg) |

<p>
  <img src="docs/screenshots/mobile-shop.jpg" alt="Shop on a phone" width="260">
  <img src="docs/screenshots/mobile-product.jpg" alt="Product page on a phone" width="260">
</p>

## Tech stack

| Part | Choice |
|---|---|
| Front end | React 19, TypeScript, Vite, React Router |
| Back end | One Cloudflare Worker serving `/api/*` (and the site's files) |
| Database | Cloudflare D1 (SQLite), with SQL migrations |
| Payments | Stripe Checkout, test mode only |
| Sign-in | Clerk (customers and admin) |
| AI help | Cloudflare Workers AI (Llama 3.1 8B), behind Turnstile and daily caps |
| Tests | Vitest + React Testing Library, Playwright + axe |
| CI/CD | GitHub Actions on every push; Cloudflare deploys `main` automatically |

## Architecture

```mermaid
flowchart LR
  B["Browser<br/>React app + service worker"] -->|"/api/*"| W["Cloudflare Worker"]
  B -. "pages and assets" .-> W
  W --> D[("D1 database<br/>products, orders, AI usage")]
  W --> AI["Workers AI"]
  W --> T["Turnstile<br/>bot check"]
  W --> C["Clerk<br/>who is signed in?"]
  W -->|"create checkout"| S["Stripe (test mode)"]
  B -->|"pays on Stripe's page"| S
  S -->|"webhook: paid"| W
```

**Checking out:** the browser sends only product ids, colours, sizes and quantities. The Worker
loads the real products and prices from D1, works out delivery, saves a `pending` order and creates
a Stripe Checkout session. When Stripe's webhook (or the confirmation page) reports payment, the
order becomes `paid_test`. If the shopper is signed in, the Worker checks their Clerk session itself
and saves their account id on the order, so it appears in their order history.

## Key decisions and trade-offs

- **The server never trusts the browser with prices.** Checkout re-reads every product from the
  database, so editing the basket in DevTools can't change what Stripe charges.
- **Cloudflare D1 instead of Supabase or Postgres.** The Worker, database and AI all sit on one free
  Cloudflare account with no separate server to run. The trade-off is SQLite's simpler feature set,
  which is plenty for a shop this size.
- **Workers AI instead of the Gemini or OpenAI free tiers.** It's free, runs next to the Worker, and
  is available in the UK without a card. Scripted answers come first, so the AI is only a fallback.
  Its answers are labelled "may be wrong" and limited to facts looked up from the database.
- **Protecting a free AI allowance.** Turnstile is checked before the daily caps, so bots can't use
  up the allowance. Visitors are counted by a hash of the date and IP address, so no raw IPs are stored.
- **Clerk for sign-in, loaded only where it's needed.** Its code downloads only on the checkout,
  account and admin pages, which keeps the shop pages fast. Admin access is decided by the Worker
  (a verified email on an allow-list), never by the front end.
- **Fail closed.** If a secret is missing, the matching feature switches off (503) rather than opening up.

## Running it locally

You'll need Node 22 or newer.

```bash
git clone https://github.com/DamiA0/dripgalore.git
cd dripgalore
npm install
npx wrangler d1 migrations apply dripgalore --local   # creates and fills a local database
cp .dev.vars.example .dev.vars                         # then add your own TEST keys
npm run dev
```

The AI help uses Cloudflare's servers even in development, so run `npx wrangler login` first. To
work without a Cloudflare account, set `DG_E2E=1` before `npm run dev`: the help drawer then uses
scripted answers only.

## Tests

| Command | What it does |
|---|---|
| `npm run typecheck` | TypeScript, exactly as the deploy build checks it |
| `npm test` | 99 unit tests (Vitest): filters, basket, help answers, input checks, AI caps, Turnstile, sign-in rules |
| `npm run test:e2e` | 24 browser tests (Playwright, desktop and mobile): a full shopping journey to Stripe, the basket surviving a reload, protected APIs refusing visitors, and axe accessibility checks |

GitHub Actions runs all of these on every push and pull request to `main`. Stripe and the checkout
API are mocked in the browser tests, so no keys are needed in CI.

## Known limitations

- Products use placeholder artwork rather than photos.
- Stripe is in test mode, so payments and orders are pretend (use card `4242 4242 4242 4242`).
- Clerk runs on its free development instance, so the sign-in box shows a "Development mode" badge.
- Order history shows paid orders only; there are no emails, refunds or stock levels.

## Next steps

- Real product photography (with credits)
- Stock levels and an "out of stock" state
- Order confirmation emails
- Moving Clerk to a production instance
