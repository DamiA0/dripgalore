// Types and helpers shared by the Worker's modules

export interface Env {
  DB: D1Database;
  AI: { run: (model: string, input: unknown) => Promise<unknown> };
  STRIPE_SECRET_KEY: string;
  STRIPE_WEBHOOK_SECRET: string;
  // Admin sign-in (Clerk). The publishable key is public (wrangler.jsonc "vars");
  // CLERK_SECRET_KEY and ADMIN_EMAILS (comma-separated) are secrets.
  CLERK_PUBLISHABLE_KEY?: string;
  CLERK_SECRET_KEY?: string;
  ADMIN_EMAILS?: string;
  // Cloudflare Turnstile bot check for /api/ask (secret; the site key is public)
  TURNSTILE_SECRET_KEY?: string;
}

// A product as stored in the database
export interface ProductRow {
  id: number;
  slug: string;
  name: string;
  section: string;
  category: string;
  price: number;
  was_price: number | null;
  colours: string;
  sizes: string;
  description: string;
  fit: string;
  fabric: string;
  is_new: number;
  popularity: number;
  active: number;
  created_at: string;
}

export interface OrderRow {
  id: string;
  created_at: string;
  status: string;
  subtotal: number;
  delivery: number;
  total: number;
  stripe_session_id: string | null;
  user_id: string | null; // Clerk user id, or null for a guest checkout
}

// Tidy up text from a request: collapse whitespace, trim and cut to a maximum length
export const clean = (value: unknown, max = 200): string =>
  typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : "";

// Turn a database row into the shape the website uses
export function toProduct(r: ProductRow) {
  return {
    id: String(r.id),
    slug: r.slug,
    name: r.name,
    section: r.section,
    category: r.category,
    price: r.price,
    wasPrice: r.was_price ?? undefined,
    colours: JSON.parse(r.colours) as string[],
    sizes: JSON.parse(r.sizes) as string[],
    description: r.description,
    fit: r.fit,
    fabric: r.fabric,
    isNew: r.is_new === 1,
    popularity: r.popularity,
  };
}
