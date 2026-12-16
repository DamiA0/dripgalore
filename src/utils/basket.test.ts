import { describe, expect, it } from "vitest";
import { basketLines, basketTotals, DELIVERY_FEE, FREE_DELIVERY_FROM } from "./basket";
import { makeProduct, PRODUCTS } from "../test/fixtures";

const item = (productId: string, qty = 1) => ({ productId, colour: "black", size: "M", qty });

describe("basketLines", () => {
  it("joins each item to its product and works out the line total", () => {
    const [line] = basketLines([item("1", 3)], PRODUCTS);
    expect(line.product.name).toBe("Boxy Tee");
    expect(line.lineTotal).toBe(6000);
  });

  it("skips items whose product no longer exists", () => {
    expect(basketLines([item("1"), item("gone")], PRODUCTS)).toHaveLength(1);
  });
});

describe("basketTotals", () => {
  const totalsFor = (...items: ReturnType<typeof item>[]) => basketTotals(basketLines(items, PRODUCTS));

  it("is all zeros for an empty basket (no delivery charge)", () => {
    expect(totalsFor()).toEqual({
      subtotal: 0,
      savings: 0,
      delivery: 0,
      total: 0,
      toFreeDelivery: FREE_DELIVERY_FROM,
    });
  });

  it("charges delivery under £50 and says how much more is needed", () => {
    const t = totalsFor(item("1")); // £20
    expect(t.delivery).toBe(DELIVERY_FEE);
    expect(t.total).toBe(2000 + DELIVERY_FEE);
    expect(t.toFreeDelivery).toBe(3000);
  });

  it("gives free delivery at exactly £50", () => {
    const fifty = makeProduct({ id: "50", price: 5000 });
    const t = basketTotals(basketLines([item("50")], [fifty]));
    expect(t.delivery).toBe(0);
    expect(t.total).toBe(5000);
    expect(t.toFreeDelivery).toBe(0);
  });

  it("adds up sale savings using the quantity", () => {
    // Hoodie: £70 down to £55, two of them saves £30
    expect(totalsFor(item("2", 2), item("1")).savings).toBe(3000);
  });
});
