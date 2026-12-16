import { describe, expect, it } from "vitest";
import { filterProducts, formatPrice, paginate, readFilters, sortProducts } from "./catalogue";
import type { FilterState } from "./catalogue";
import { PRODUCTS } from "../test/fixtures";

const noFilters: FilterState = { sizes: [], colours: [], sort: "popular", page: 1 };
const ids = (list: { id: string }[]) => list.map((p) => p.id);

describe("readFilters", () => {
  it("reads sizes, colours, price, sort and page from the query string", () => {
    const f = readFilters(new URLSearchParams("size=M,L&colour=black&price=25-50&sort=price-asc&page=2"));
    expect(f).toEqual({
      section: undefined,
      category: undefined,
      sizes: ["M", "L"],
      colours: ["black"],
      price: "25-50",
      sort: "price-asc",
      page: 2,
    });
  });

  it("uses sensible defaults when nothing is set", () => {
    expect(readFilters(new URLSearchParams())).toMatchObject({
      sizes: [],
      colours: [],
      sort: "popular",
      page: 1,
    });
  });

  it("falls back to 'popular' for an unknown sort", () => {
    expect(readFilters(new URLSearchParams("sort=cheapest")).sort).toBe("popular");
  });

  it.each(["0", "-3", "abc"])("treats page=%s as page 1", (page) => {
    expect(readFilters(new URLSearchParams(`page=${page}`)).page).toBe(1);
  });

  it("ignores empty entries in lists", () => {
    expect(readFilters(new URLSearchParams("size=M,,L,")).sizes).toEqual(["M", "L"]);
  });

  it("prefers the category from the route over the query string", () => {
    const f = readFilters(new URLSearchParams("category=caps"), "men", "hoodies");
    expect(f.section).toBe("men");
    expect(f.category).toBe("hoodies");
  });
});

describe("filterProducts", () => {
  it("returns everything with no filters", () => {
    expect(filterProducts(PRODUCTS, noFilters)).toHaveLength(PRODUCTS.length);
  });

  it("filters by section and category", () => {
    expect(ids(filterProducts(PRODUCTS, { ...noFilters, section: "men" }))).toEqual(["1", "2"]);
    expect(ids(filterProducts(PRODUCTS, { ...noFilters, section: "men", category: "hoodies" }))).toEqual(["2"]);
  });

  it("matches a product if it has any of the chosen sizes", () => {
    expect(ids(filterProducts(PRODUCTS, { ...noFilters, sizes: ["XS", "XL"] }))).toEqual(["2", "3"]);
  });

  it("matches a product if it has any of the chosen colours", () => {
    expect(ids(filterProducts(PRODUCTS, { ...noFilters, colours: ["olive", "navy"] }))).toEqual(["2", "3"]);
  });

  it("includes the lower price bound and excludes the upper one", () => {
    // £25–£50 band: 2500 <= price < 5000, so £45 is in and £20 / £55 are out
    expect(ids(filterProducts(PRODUCTS, { ...noFilters, price: "25-50" }))).toEqual(["3"]);
    expect(ids(filterProducts(PRODUCTS, { ...noFilters, price: "75-up" }))).toEqual(["4"]);
  });

  it("combines filters", () => {
    expect(filterProducts(PRODUCTS, { ...noFilters, section: "men", colours: ["olive"] })).toEqual([]);
  });
});

describe("sortProducts", () => {
  it("sorts by popularity by default", () => {
    expect(ids(sortProducts(PRODUCTS, "popular"))).toEqual(["2", "1", "3", "4"]);
  });

  it("sorts by price both ways", () => {
    expect(ids(sortProducts(PRODUCTS, "price-asc"))).toEqual(["1", "3", "2", "4"]);
    expect(ids(sortProducts(PRODUCTS, "price-desc"))).toEqual(["4", "2", "3", "1"]);
  });

  it("puts new products first, newest id first", () => {
    expect(ids(sortProducts(PRODUCTS, "newest"))).toEqual(["4", "3", "2", "1"]);
  });

  it("doesn't change the original list", () => {
    const before = ids(PRODUCTS);
    sortProducts(PRODUCTS, "price-desc");
    expect(ids(PRODUCTS)).toEqual(before);
  });
});

describe("paginate", () => {
  const items = Array.from({ length: 25 }, (_, i) => i + 1);

  it("returns the right slice and page count", () => {
    expect(paginate(items, 2, 10)).toEqual({
      items: [11, 12, 13, 14, 15, 16, 17, 18, 19, 20],
      totalPages: 3,
      current: 2,
    });
  });

  it("returns a short last page", () => {
    expect(paginate(items, 3, 10).items).toEqual([21, 22, 23, 24, 25]);
  });

  it("clamps a page past the end to the last page", () => {
    expect(paginate(items, 99, 10).current).toBe(3);
  });

  it("always has at least one page, even when empty", () => {
    expect(paginate([], 1, 10)).toEqual({ items: [], totalPages: 1, current: 1 });
  });
});

describe("formatPrice", () => {
  it.each([
    [4500, "£45.00"],
    [399, "£3.99"],
    [0, "£0.00"],
    [123456, "£1,234.56"],
  ])("formats %i pence as %s", (pence, expected) => {
    expect(formatPrice(pence)).toBe(expected);
  });
});
