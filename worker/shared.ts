// Types and helpers shared by the Worker's modules

export interface Env {
  DB: D1Database;
  AI: { run: (model: string, input: unknown) => Promise<unknown> };
  STRIPE_SECRET_KEY: string;
  STRIPE_WEBHOOK_SECRET: string;
  // Local testing only (put ADMIN_DEV_BYPASS=1 in .dev.vars). Ignored anywhere but localhost.
  ADMIN_DEV_BYPASS?: string;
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
