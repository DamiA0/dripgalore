// Colours and sizes the shop allows. Shared by the website and the Worker (no browser-only code here).

export interface Colour {
  name: string;
  hex: string;
}

export const COLOURS = {
  black: { name: "Black", hex: "#1a1a1a" },
  white: { name: "White", hex: "#f4f4f2" },
  grey: { name: "Grey", hex: "#9a9a9a" },
  navy: { name: "Navy", hex: "#1f2a44" },
  olive: { name: "Olive", hex: "#5b6b3a" },
  sand: { name: "Sand", hex: "#d8c7a6" },
  brown: { name: "Brown", hex: "#6b4a32" },
  cream: { name: "Cream", hex: "#efe6d2" },
  lime: { name: "Lime", hex: "#c6ff3d" },
  red: { name: "Red", hex: "#c8312b" },
  blue: { name: "Blue", hex: "#3a6fd8" },
  pink: { name: "Pink", hex: "#efb7c8" },
} satisfies Record<string, Colour>;

export type ColourKey = keyof typeof COLOURS;

export const SIZE_ORDER = ["XS", "S", "M", "L", "XL", "XXL", "S/M", "L/XL", "One size"];
