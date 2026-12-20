// Placeholder artwork for products that have no photo yet.
// Each shape is drawn on a 100 x 100 grid:
//   body    = filled in the product's colour, with a dark outline
//   details = lines only (seams, cuffs, zips, pockets...) drawn on top
//   straps  = handles and straps that sit outside the body, drawn in a dark line

export interface Shape {
  body: string[];
  details: string[];
  straps?: string[];
}

// ---- Building blocks -------------------------------------------------------

const TEE = "M36 14 Q50 24 64 14 L82 22 L94 46 L81 52 L75 42 L75 88 L25 88 L25 42 L19 52 L6 46 L18 22 Z";
const LONG_SLEEVE =
  "M38 14 Q50 22 62 14 L80 20 Q88 24 90 40 L94 74 L82 77 L74 42 L74 90 H26 L26 42 L18 77 L6 74 L10 40 Q12 24 20 20 Z";
const HOOD = "M35 18 Q34 4 50 4 Q66 4 65 18 Q58 28 50 28 Q42 28 35 18 Z";

const CUFFS = ["M7 68 L19.5 71", "M93 68 L80.5 71"];
const HEM = "M26 84 H74";
const CREW_RIB = "M39 15.5 Q50 26 61 15.5";
const CENTRE_ZIP = "M50 26 V90";

// ---- Tops ------------------------------------------------------------------

const tee = (pocket: boolean): Shape => ({
  body: [TEE],
  details: [CREW_RIB, "M10 38 L22 44", "M90 38 L78 44", ...(pocket ? ["M58 36 H68 V47 H58 Z"] : [])],
});

const longSleeve: Shape = { body: [LONG_SLEEVE], details: [CREW_RIB, ...CUFFS] };

const jumper = (zip: boolean): Shape => ({
  body: [LONG_SLEEVE],
  details: zip
    ? ["M42 15 L50 22 L58 15", "M50 22 V42", ...CUFFS, HEM]
    : [CREW_RIB, ...CUFFS, HEM],
});

const hoodie = (zip: boolean): Shape => ({
  body: [LONG_SLEEVE, HOOD],
  details: [
    "M40 18 Q40 10 50 10 Q60 10 60 18 Q55 24 50 24 Q45 24 40 18 Z", // face opening
    "M46 25 L45 40", "M54 25 L55 40",                                 // drawstrings
    ...(zip ? [CENTRE_ZIP, "M30 62 L36 74", "M70 62 L64 74"] : ["M36 62 H64 L68 78 H32 Z"]),
    ...CUFFS, HEM,
  ],
});

const jacket = (style: "puffer" | "denim" | "plain"): Shape => ({
  body: [LONG_SLEEVE],
  details: [
    "M38 14 L45 28 L50 21", "M62 14 L55 28 L50 21", // collar
    "M50 21 V90",                                     // zip / buttons
    ...CUFFS,
    ...(style === "puffer" ? ["M26 38 H74", "M26 54 H74", "M26 70 H74", "M9 50 L25 52", "M91 50 L75 52"] : []),
    ...(style === "denim" ? ["M32 38 H44 V48 H32 Z", "M56 38 H68 V48 H56 Z", HEM] : []),
    ...(style === "plain" ? ["M31 64 H42", "M58 64 H69"] : []),
  ],
});

// ---- Bottoms ---------------------------------------------------------------

const trousers = (style: "cargo" | "jogger" | "wide" | "plain"): Shape => {
  const body =
    style === "jogger" ? "M28 10 H72 L71 82 L67 90 H55 L50 38 L45 90 H33 L29 82 Z"
    : style === "wide" ? "M28 10 H72 L82 90 H57 L50 38 L43 90 H18 Z"
    : "M28 10 H72 L76 90 H57 L50 38 L43 90 H24 Z";
  return {
    body: [body],
    details: [
      "M28.3 16 H71.7", // waistband
      "M50 16 V32",     // fly
      ...(style === "cargo" ? ["M27 46 H37 V60 H27 Z", "M63 46 H73 V60 H63 Z"] : []),
      ...(style === "jogger" ? ["M30 82 H46", "M54 82 H70", "M45 16 L46 24", "M55 16 L54 24"] : []),
    ],
  };
};

// ---- Accessories -----------------------------------------------------------

const cap: Shape = {
  body: ["M18 62 Q18 30 48 30 Q74 30 76 62 Z", "M56 62 H90 Q95 68 86 70 H56 Z"],
  details: ["M47 30 Q40 46 40 62", "M47 30 Q58 46 60 62"],
};

const beanie: Shape = {
  body: ["M24 66 Q24 22 50 22 Q76 22 76 66 Z", "M20 64 H80 V82 H20 Z"],
  details: ["M30 64 V82", "M40 64 V82", "M50 64 V82", "M60 64 V82", "M70 64 V82"],
};

const tote: Shape = {
  body: ["M22 36 H78 L82 88 H18 Z", "M36 36 V28 Q50 10 64 28 V36 H58 V29 Q50 19 42 29 V36 Z"],
  details: [],
};

const backpack: Shape = {
  body: ["M28 24 Q28 14 38 14 H62 Q72 14 72 24 V88 Q72 92 68 92 H32 Q28 92 28 88 Z"],
  straps: ["M44 14 Q44 6 50 6 Q56 6 56 14"],
  details: ["M34 30 H66", "M34 56 H66 V84 H34 Z", "M34 64 H66"],
};

const crossbody: Shape = {
  body: ["M26 50 H74 Q78 50 78 56 V84 Q78 88 74 88 H26 Q22 88 22 84 V56 Q22 50 26 50 Z"],
  straps: ["M26 51 Q50 -4 74 51"],
  details: ["M22 64 H78", "M48 64 V70 H52 V64"],
};

const socks = (stripes: boolean): Shape => ({
  body: ["M38 10 H62 V56 L78 70 Q86 84 72 88 H46 Q36 88 38 76 Z"],
  details: ["M38 18 H62", ...(stripes ? ["M38 24 H62", "M38 28 H62"] : [])],
});

// ---- Choosing a shape ------------------------------------------------------

/** Picks the outline for a product from its category, plus words in its name. */
export function shapeFor(product: { category: string; name: string }): Shape {
  const name = product.name.toLowerCase();
  const has = (word: string) => name.includes(word);

  switch (product.category) {
    case "t-shirts": return has("long sleeve") ? longSleeve : tee(has("pocket"));
    case "jumpers": return jumper(has("zip"));
    case "hoodies": return hoodie(has("zip"));
    case "jackets": return jacket(has("puffer") ? "puffer" : has("denim") ? "denim" : "plain");
    case "trousers":
      return trousers(has("cargo") ? "cargo" : has("wide") ? "wide" : has("jogger") ? "jogger" : "plain");
    case "caps": return cap;
    case "beanies": return beanie;
    case "bags": return has("backpack") ? backpack : has("crossbody") ? crossbody : tote;
    case "socks": return socks(has("sports"));
    default: return tee(false);
  }
}

/** Detail lines need to show up on both black and white clothes. */
export function detailColour(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  const brightness = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return brightness < 0.45 ? "rgba(255,255,255,.45)" : "rgba(0,0,0,.3)";
}
