import { describe, expect, it } from "vitest";
import { rowToInput, validateEdit, validateProduct, type ProductInput } from "./validate";
import type { ProductRow } from "./shared";

const good: ProductInput = {
  slug: "men-test-hoodie",
  name: "Test Hoodie",
  section: "men",
  category: "hoodies",
  price: 4500,
  wasPrice: null,
  colours: ["black", "grey"],
  sizes: ["S", "M", "L"],
  description: "A soft hoodie for testing.",
  fit: "Relaxed fit",
  fabric: "100% cotton",
  isNew: true,
  popularity: 50,
  active: true,
};

const errorsFor = (input: unknown) => {
  const result = validateProduct(input);
  return result.ok ? [] : result.errors;
};

describe("validateProduct", () => {
  it("accepts a valid product", () => {
    expect(validateProduct(good)).toEqual({ ok: true, value: good });
  });

  it("fills in defaults for optional fields", () => {
    const { isNew: _n, popularity: _p, active: _a, wasPrice: _w, ...required } = good;
    const result = validateProduct(required);
    expect(result.ok && result.value).toMatchObject({ isNew: false, popularity: 0, active: true, wasPrice: null });
  });

  it("puts colours and sizes in the shop's standard order", () => {
    const result = validateProduct({ ...good, sizes: ["L", "S", "M"] });
    expect(result.ok && result.value.sizes).toEqual(["S", "M", "L"]);
  });

  it.each(["Men Hoodie", "men_hoodie", "-men", "men--hoodie", ""])("rejects the slug %j", (slug) => {
    expect(errorsFor({ ...good, slug })[0]).toMatch(/^Slug/);
  });

  it("rejects prices that aren't whole pence in range", () => {
    for (const price of [0, -100, 45.5, "4500", 100_001]) {
      expect(errorsFor({ ...good, price })).toEqual([expect.stringMatching(/^Price/)]);
    }
  });

  it("requires the 'was' price to be higher than the price", () => {
    expect(errorsFor({ ...good, wasPrice: 4500 })).toEqual([expect.stringMatching(/higher than the price/)]);
    expect(validateProduct({ ...good, wasPrice: 6000 }).ok).toBe(true);
  });

  it("only allows categories from the chosen section", () => {
    expect(errorsFor({ ...good, category: "caps" })).toEqual([expect.stringMatching(/^Category must be one of: hoodies/)]);
    expect(errorsFor({ ...good, section: "kids" })).toEqual([expect.stringMatching(/^Section/)]);
  });

  it("rejects unknown or repeated colours and sizes", () => {
    expect(errorsFor({ ...good, colours: ["black", "purple"] })).toEqual(["Unknown colour: purple."]);
    expect(errorsFor({ ...good, sizes: ["M", "M"] })).toEqual(["Each size should only be listed once."]);
    expect(errorsFor({ ...good, sizes: [] })).toEqual(["Choose at least one size."]);
  });

  it("checks text lengths after tidying whitespace", () => {
    expect(errorsFor({ ...good, name: "   A   " })).toEqual(["Name must be between 2 and 80 characters."]);
    expect(errorsFor({ ...good, description: "x".repeat(1001) })).toEqual([
      "Description must be between 10 and 1000 characters.",
    ]);
  });

  it("reports every problem at once, so the admin can fix them together", () => {
    expect(errorsFor({})).toHaveLength(9);
    expect(errorsFor("not an object")).toHaveLength(9);
  });

  it("rejects flags that aren't true or false", () => {
    expect(errorsFor({ ...good, active: "yes" })).toEqual(["active must be true or false."]);
  });
});

describe("validateEdit", () => {
  it("changes only the fields sent", () => {
    const result = validateEdit(good, { price: 3000, active: false });
    expect(result).toEqual({ ok: true, value: { ...good, price: 3000, active: false } });
  });

  it("checks the edited product as a whole", () => {
    const onSale = { ...good, wasPrice: 6000 };
    expect(validateEdit(onSale, { price: 7000 }).ok).toBe(false);
    expect(validateEdit(onSale, { price: 7000, wasPrice: null }).ok).toBe(true);
  });

  it("doesn't allow the slug to change", () => {
    expect(validateEdit(good, { slug: "something-else" })).toMatchObject({ ok: false });
    expect(validateEdit(good, { slug: good.slug }).ok).toBe(true);
  });

  it("rejects fields that don't exist", () => {
    expect(validateEdit(good, { id: 99, created_at: "x" })).toEqual({
      ok: false,
      errors: ["Unknown fields: id, created_at."],
    });
  });
});

describe("rowToInput", () => {
  it("turns a database row back into editable details", () => {
    const row: ProductRow = {
      id: 1, slug: good.slug, name: good.name, section: "men", category: "hoodies", price: 4500,
      was_price: null, colours: '["black","grey"]', sizes: '["S","M","L"]', description: good.description,
      fit: good.fit, fabric: good.fabric, is_new: 1, popularity: 50, active: 1, created_at: "2026-01-01 00:00:00",
    };
    expect(rowToInput(row)).toEqual(good);
  });
});
