import { COLOURS, type ColourKey, type Product } from "../data/products";
import { detailColour, shapeFor, type Shape } from "./productShapes";

interface Props {
  product: Product;
  colour?: ColourKey;
}

export default function ProductImage({ product, colour }: Props) {
  const chosen = colour ?? product.colours[0];
  const c = COLOURS[chosen] ?? COLOURS.black;
  const src = product.photos[chosen] ?? product.photos.default;

  // Real photo if there is one
  if (src) {
    return (
      <img src={src} alt={`${product.name} in ${c.name}`} loading="lazy" className="product-img" />
    );
  }

  // Otherwise a coloured outline drawing of that type of product
  return (
    <div className="product-img placeholder-img" role="img" aria-label={`${product.name} in ${c.name}`}>
      <ShapeArt shape={shapeFor(product)} hex={c.hex} />
    </div>
  );
}

/** Draws one of the outlines from productShapes.ts in the given colour (decorative only). */
export function ShapeArt({ shape, hex, className }: { shape: Shape; hex: string; className?: string }) {
  const line = detailColour(hex);
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" focusable="false" className={className}>
      {shape.straps?.map((d) => (
        <path key={d} d={d} fill="none" stroke="rgba(0,0,0,.55)" strokeWidth="2" strokeLinecap="round" />
      ))}
      {shape.body.map((d) => (
        <path key={d} d={d} fill={hex} stroke="rgba(0,0,0,.35)" strokeWidth="1.5" strokeLinejoin="round" />
      ))}
      {shape.details.map((d) => (
        <path key={d} d={d} fill="none" stroke={line} strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
      ))}
    </svg>
  );
}
