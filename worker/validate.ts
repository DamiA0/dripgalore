// Checks product details sent to the admin API before they go into the database.
// Kept free of database code so it can be unit tested on its own.
import { SECTIONS } from "../src/data/navigation";
import { COLOURS, SIZE_ORDER } from "../src/data/options";
import { clean, type ProductRow } from "./shared";

export interface ProductInput {
  slug: string;
  name: string;
  section: string;
  category: string;
  price: number;           // pence
  wasPrice: number | null; // pence, only when on sale
  colours: string[];
  sizes: string[];
  description: string;
  fit: string;
  fabric: string;
  isNew: boolean;
  popularity: number;
  active: boolean;
}

export type Validation = { ok: true; value: ProductInput } | { ok: false; errors: string[] };

export const MAX_PRICE = 100_000; // £1,000.00
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const EDITABLE_FIELDS = [
  "name", "section", "category", "price", "wasPrice", "colours", "sizes",
  "description", "fit", "fabric", "isNew", "popularity", "active",
] as const;

const isWholeNumber = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v);

function textField(errors: string[], value: unknown, label: string, min: number, max: number): string {
  const text = clean(value, max + 1);
  if (text.length < min || text.length > max) {
    errors.push(`${label} must be between ${min} and ${max} characters.`);
  }
  return text;
}

function listField(errors: string[], value: unknown, label: string, allowed: readonly string[]): string[] {
  if (!Array.isArray(value) || value.length === 0) {
    errors.push(`Choose at least one ${label}.`);
    return [];
  }
  const unknown = value.filter((v) => typeof v !== "string" || !allowed.includes(v));
  if (unknown.length) errors.push(`Unknown ${label}: ${unknown.map(String).join(", ")}.`);
  if (new Set(value).size !== value.length) errors.push(`Each ${label} should only be listed once.`);
  // Keep the shop's standard order (e.g. sizes XS, S, M...)
  return allowed.filter((a) => value.includes(a));
}

// Validate a complete product (used when creating, and after merging an edit)
export function validateProduct(raw: unknown): Validation {
  const body = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const errors: string[] = [];

  const slug = typeof body.slug === "string" ? body.slug.trim() : "";
  if (!SLUG_PATTERN.test(slug) || slug.length > 80) {
    errors.push("Slug must be lowercase letters, numbers and single hyphens, e.g. men-boxy-logo-tee.");
  }

  const name = textField(errors, body.name, "Name", 2, 80);

  const section = SECTIONS.find((s) => s.slug === body.section);
  if (!section) errors.push(`Section must be one of: ${SECTIONS.map((s) => s.slug).join(", ")}.`);
  const category = typeof body.category === "string" ? body.category : "";
  if (section && !section.categories.some((c) => c.slug === category)) {
    errors.push(`Category must be one of: ${section.categories.map((c) => c.slug).join(", ")}.`);
  }

  const price = body.price;
  if (!isWholeNumber(price) || price < 1 || price > MAX_PRICE) {
    errors.push(`Price must be a whole number of pence from 1 to ${MAX_PRICE} (£1,000).`);
  }

  let wasPrice: number | null = null;
  if (body.wasPrice !== undefined && body.wasPrice !== null) {
    if (!isWholeNumber(body.wasPrice) || body.wasPrice > MAX_PRICE) {
      errors.push("The 'was' price must be a whole number of pence, or empty when not on sale.");
    } else if (isWholeNumber(price) && body.wasPrice <= price) {
      errors.push("The 'was' price must be higher than the price, or empty when not on sale.");
    } else {
      wasPrice = body.wasPrice;
    }
  }

  const colours = listField(errors, body.colours, "colour", Object.keys(COLOURS));
  const sizes = listField(errors, body.sizes, "size", SIZE_ORDER);
  const description = textField(errors, body.description, "Description", 10, 1000);
  const fit = textField(errors, body.fit, "Fit", 2, 200);
  const fabric = textField(errors, body.fabric, "Fabric", 2, 200);

  const popularity = body.popularity ?? 0;
  if (!isWholeNumber(popularity) || popularity < 0 || popularity > 100) {
    errors.push("Popularity must be a whole number from 0 to 100.");
  }
  for (const flag of ["isNew", "active"] as const) {
    if (body[flag] !== undefined && typeof body[flag] !== "boolean") errors.push(`${flag} must be true or false.`);
  }

  if (errors.length) return { ok: false, errors };
  return {
    ok: true,
    value: {
      slug, name, section: section!.slug, category, price: price as number, wasPrice,
      colours, sizes, description, fit, fabric,
      isNew: body.isNew === true,
      popularity: popularity as number,
      active: body.active !== false,
    },
  };
}

// The current product from the database, in the same shape the admin API accepts
export function rowToInput(r: ProductRow): ProductInput {
  return {
    slug: r.slug,
    name: r.name,
    section: r.section,
    category: r.category,
    price: r.price,
    wasPrice: r.was_price,
    colours: JSON.parse(r.colours) as string[],
    sizes: JSON.parse(r.sizes) as string[],
    description: r.description,
    fit: r.fit,
    fabric: r.fabric,
    isNew: r.is_new === 1,
    popularity: r.popularity,
    active: r.active === 1,
  };
}

// Apply an edit to an existing product, then validate the result as a whole
// (so e.g. lowering the price below the 'was' price is caught)
export function validateEdit(current: ProductInput, raw: unknown): Validation {
  const body = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  if (body.slug !== undefined && body.slug !== current.slug) {
    return { ok: false, errors: ["The slug can't be changed: it's used in web addresses and photo names."] };
  }
  const unknownFields = Object.keys(body).filter(
    (k) => k !== "slug" && !(EDITABLE_FIELDS as readonly string[]).includes(k)
  );
  if (unknownFields.length) return { ok: false, errors: [`Unknown fields: ${unknownFields.join(", ")}.`] };

  const merged: Record<string, unknown> = { ...current };
  for (const field of EDITABLE_FIELDS) if (field in body) merged[field] = body[field];
  return validateProduct(merged);
}
