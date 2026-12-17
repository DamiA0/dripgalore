import type { SectionSlug } from "./navigation";
import type { ColourKey } from "./options";

// Re-exported so existing imports from "./products" keep working
export { COLOURS, SIZE_ORDER, type Colour, type ColourKey } from "./options";

export interface Product {
  id: string;
  slug: string;
  name: string;
  section: SectionSlug;
  category: string;
  price: number;      // in pence: 4500 = £45.00
  wasPrice?: number;  // original price if it's on sale
  colours: ColourKey[];
  sizes: string[];
  description: string;
  fit: string;
  fabric: string;
  photos: Partial<Record<string, string>>; // "default" photo and/or one per colour
  isNew: boolean;
  popularity: number;
}

// A product as it arrives from the API (photos are added in the browser)
export type ApiProduct = Omit<Product, "photos">;

// Finds photos in src/assets/products automatically:
//   men-boxy-logo-tee.webp         -> default photo
//   men-boxy-logo-tee--black.webp  -> photo for the black colour
const PHOTO_FILES = import.meta.glob<string>("../assets/products/*.webp", {
  eager: true,
  query: "?url",
  import: "default",
});

export function photosFor(slug: string): Partial<Record<string, string>> {
  const photos: Partial<Record<string, string>> = {};
  for (const [path, url] of Object.entries(PHOTO_FILES)) {
    const name = path.split("/").pop()!.replace(".webp", "");
    if (name === slug) photos.default = url;
    else if (name.startsWith(`${slug}--`)) photos[name.slice(slug.length + 2)] = url;
  }
  return photos;
}

export function withPhotos(p: ApiProduct): Product {
  return { ...p, photos: photosFor(p.slug) };
}