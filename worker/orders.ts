// Turning order rows into the JSON the front end shows (used by the admin and account pages)
import type { OrderRow } from "./shared";

type ItemRow = {
  order_id: string;
  product_id: number;
  name: string;
  colour: string;
  size: string;
  qty: number;
  unit_price: number;
};

// Fetch the items for all the given orders in ONE query, then attach them to their orders
export async function ordersWithItems(db: D1Database, orders: OrderRow[]) {
  let items: ItemRow[] = [];
  if (orders.length) {
    const placeholders = orders.map(() => "?").join(", ");
    ({ results: items } = await db
      .prepare(
        `SELECT order_id, product_id, name, colour, size, qty, unit_price
         FROM order_items WHERE order_id IN (${placeholders}) ORDER BY id`
      )
      .bind(...orders.map((o) => o.id))
      .all<ItemRow>());
  }

  return orders.map((o) => ({
    id: o.id,
    createdAt: o.created_at,
    status: o.status,
    subtotal: o.subtotal,
    delivery: o.delivery,
    total: o.total,
    items: items
      .filter((i) => i.order_id === o.id)
      .map((i) => ({
        productId: String(i.product_id),
        name: i.name,
        colour: i.colour,
        size: i.size,
        qty: i.qty,
        unitPrice: i.unit_price,
      })),
  }));
}
