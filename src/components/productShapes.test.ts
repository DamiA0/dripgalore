import { describe, expect, it } from "vitest";
import { detailColour, shapeFor } from "./productShapes";

const shape = (category: string, name: string) => shapeFor({ category, name });

describe("shapeFor", () => {
  it("gives long-sleeved tops long sleeves, not the T-shirt outline", () => {
    const tee = shape("t-shirts", "Boxy Logo Tee").body[0];
    expect(shape("t-shirts", "Ribbed Long Sleeve Top").body[0]).not.toBe(tee);
    expect(shape("jumpers", "Crew Neck Jumper").body[0]).not.toBe(tee);
    expect(shape("jackets", "Coach Jacket").body[0]).not.toBe(tee);
  });

  it("adds a hood to hoodies and a zip line to zip hoodies", () => {
    const pullover = shape("hoodies", "Drip Graphic Hoodie");
    const zip = shape("hoodies", "Essential Zip Hoodie");
    expect(pullover.body).toHaveLength(2); // body + hood
    expect(zip.details.length).toBeGreaterThan(0);
    expect(zip.details).not.toEqual(pullover.details);
  });

  it("tells caps, beanies and each kind of bag apart", () => {
    expect(shape("caps", "Drip Logo Cap")).not.toEqual(shape("beanies", "Ribbed Beanie"));
    const bags = ["Canvas Tote Bag", "Everyday Backpack", "Crossbody Bag"].map((n) => shape("bags", n));
    expect(new Set(bags.map((b) => b.body[0])).size).toBe(3);
  });

  it("gives cargo trousers pockets and wide-leg joggers a wide leg", () => {
    const plain = shape("trousers", "Straight Leg Chinos");
    expect(shape("trousers", "Relaxed Cargo Trousers").details.length).toBeGreaterThan(plain.details.length);
    expect(shape("trousers", "Wide Leg Joggers").body[0]).not.toBe(shape("trousers", "Tapered Joggers").body[0]);
  });

  it("falls back to a T-shirt for an unknown category", () => {
    expect(shape("scarves", "Wool Scarf").body).toEqual(shape("t-shirts", "Baby Tee").body);
  });
});

describe("detailColour", () => {
  it("uses light lines on dark clothes and dark lines on light clothes", () => {
    expect(detailColour("#1a1a1a")).toContain("255,255,255");
    expect(detailColour("#f4f4f2")).toContain("0,0,0");
  });
});
