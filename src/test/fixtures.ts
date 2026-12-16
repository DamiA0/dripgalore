import type { Product } from "../data/products";

// Small, hand-made products so tests don't depend on the real database
export function makeProduct(overrides: Partial<Product> = {}): Product {
  return {
    id: "1",
    slug: "test-tee",
    name: "Test Tee",
    section: "men",
    category: "t-shirts",
    price: 2000,
    colours: ["black"],
    sizes: ["S", "M", "L"],
    description: "A test T-shirt.",
    fit: "Regular fit",
    fabric: "100% cotton",
    photos: {},
    isNew: false,
    popularity: 50,
    ...overrides,
  };
}

export const PRODUCTS: Product[] = [
  makeProduct({ id: "1", slug: "boxy-tee", name: "Boxy Tee", price: 2000, popularity: 80 }),
  makeProduct({
    id: "2",
    slug: "heavy-hoodie",
    name: "Heavy Hoodie",
    category: "hoodies",
    price: 5500,
    wasPrice: 7000,
    colours: ["grey", "navy"],
    sizes: ["M", "L", "XL"],
    popularity: 95,
  }),
  makeProduct({
    id: "3",
    slug: "cargo-trousers",
    name: "Cargo Trousers",
    section: "women",
    category: "trousers",
    price: 4500,
    colours: ["olive", "black"],
    sizes: ["XS", "S"],
    isNew: true,
    popularity: 40,
  }),
  makeProduct({
    id: "4",
    slug: "logo-cap",
    name: "Logo Cap",
    section: "accessories",
    category: "caps",
    price: 8000,
    sizes: ["One size"],
    isNew: true,
    popularity: 10,
  }),
];
