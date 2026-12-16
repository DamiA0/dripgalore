import { describe, expect, it } from "vitest";
import { FALLBACK_ANSWER, scriptedAnswer, scriptedMatch } from "./help";
import { PRODUCTS } from "../test/fixtures";

const tee = PRODUCTS[0];
const hoodie = PRODUCTS[1]; // on sale

describe("scriptedMatch", () => {
  it("answers fabric questions about the current product", () => {
    expect(scriptedMatch("What's it made of?", tee)).toBe("The Boxy Tee is made from 100% cotton.");
  });

  it("lists the product's sizes", () => {
    expect(scriptedMatch("What sizes does it come in?", tee)).toContain("S, M, L");
  });

  it("mentions the sale price when there is one", () => {
    expect(scriptedMatch("Is it on sale?", hoodie)).toBe("It's on sale for £55.00, down from £70.00.");
  });

  it("is not fooled by punctuation or capitals", () => {
    expect(scriptedMatch("WHAT FABRIC???", tee)).toContain("100% cotton");
  });

  it("sends delivery questions to the FAQ, even on a product page", () => {
    expect(scriptedMatch("How much is delivery?", tee)).toContain("£3.99");
  });

  it("answers FAQ questions without a product", () => {
    expect(scriptedMatch("What is your returns policy?")).toContain("30 days");
  });

  it("only matches whole words", () => {
    // "dryer" shouldn't count as "dry", and "returning" isn't "return"
    expect(scriptedMatch("zzz dryer zzz", tee)).toBeNull();
  });

  it("returns null when nothing matches", () => {
    expect(scriptedMatch("Tell me a joke")).toBeNull();
  });
});

describe("scriptedAnswer", () => {
  it("falls back to the default answer when nothing matches", () => {
    expect(scriptedAnswer("Tell me a joke")).toBe(FALLBACK_ANSWER);
  });
});
