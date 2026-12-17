// Admin API: /api/admin/*. Every route checks requireAdmin() first.
//   GET   /api/admin/me              -> who is signed in
//   GET   /api/admin/products        -> every product, including hidden ones
//   POST  /api/admin/products        -> create a product
//   PATCH /api/admin/products/:id    -> edit a product (send only the fields that change;
//                                       { "active": false } hides it from the shop)
//   GET   /api/admin/orders?page=&status=  -> test orders, newest first, with their items
import { requireAdmin } from "./auth";
import { type Env, type OrderRow, type ProductRow, toProduct } from "./shared";
import { type ProductInput, rowToInput, validateEdit, validateProduct } from "./validate";

const ORDERS_PER_PAGE = 25;
const ORDER_STATUSES = ["pending", "paid_test"];

// Admin data is private and changes often: never let a browser or proxy cache it
const json = (data: unknown, status = 200) =>
  Response.json(data, { status, headers: { "Cache-Control": "no-store" } });

const adminProduct = (r: ProductRow) => ({ ...toProduct(r), active: r.active === 1, createdAt: r.created_at });

async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return undefined;
  }
}

// The same columns in the same order for INSERT and UPDATE
function productValues(p: ProductInput) {
  return [
    p.name, p.section, p.category, p.price, p.wasPrice,
    JSON.stringify(p.colours), JSON.stringify(p.sizes),
    p.description, p.fit, p.fabric, p.isNew ? 1 : 0, p.popularity, p.active ? 1 : 0,
  ];
}

async function listProducts(env: Env) {
  const { results } = await env.DB.prepare("SELECT * FROM products ORDER BY id").all<ProductRow>();
  return json({ products: results.map(adminProduct) });
}

async function createProduct(request: Request, env: Env) {
  const check = validateProduct(await readJson(request));
  if (!check.ok) return json({ error: "Please fix the highlighted details.", errors: check.errors }, 400);

  try {
    const row = await env.DB
      .prepare(
        `INSERT INTO products (slug, name, section, category, price, was_price, colours, sizes,
           description, fit, fabric, is_new, popularity, active)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         RETURNING *`
      )
      .bind(check.value.slug, ...productValues(check.value))
      .first<ProductRow>();
    return json({ product: adminProduct(row!) }, 201);
  } catch (err) {
    if (String(err).includes("UNIQUE constraint failed")) {
      return json({ error: "A product with that slug already exists.", errors: ["Slug is already in use."] }, 409);
    }
    throw err;
  }
}

async function updateProduct(request: Request, env: Env, id: number) {
  const current = await env.DB.prepare("SELECT * FROM products WHERE id = ?").bind(id).first<ProductRow>();
  if (!current) return json({ error: "Product not found" }, 404);

  const check = validateEdit(rowToInput(current), await readJson(request));
  if (!check.ok) return json({ error: "Please fix the highlighted details.", errors: check.errors }, 400);

  const row = await env.DB
    .prepare(
      `UPDATE products SET name = ?, section = ?, category = ?, price = ?, was_price = ?, colours = ?,
         sizes = ?, description = ?, fit = ?, fabric = ?, is_new = ?, popularity = ?, active = ?
       WHERE id = ?
       RETURNING *`
    )
    .bind(...productValues(check.value), id)
    .first<ProductRow>();
  return json({ product: adminProduct(row!) });
}

async function listOrders(url: URL, env: Env) {
  const page = Math.max(1, Math.floor(Number(url.searchParams.get("page"))) || 1);
  const status = url.searchParams.get("status");
  if (status && !ORDER_STATUSES.includes(status)) {
    return json({ error: `Status must be one of: ${ORDER_STATUSES.join(", ")}` }, 400);
  }

  const where = status ? "WHERE status = ?" : "";
  const filter = status ? [status] : [];
  const [countResult, ordersResult] = await env.DB.batch([
    env.DB.prepare(`SELECT COUNT(*) AS total FROM orders ${where}`).bind(...filter),
    env.DB
      .prepare(`SELECT * FROM orders ${where} ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?`)
      .bind(...filter, ORDERS_PER_PAGE, (page - 1) * ORDERS_PER_PAGE),
  ]);
  const total = (countResult.results[0] as { total: number }).total;
  const orders = ordersResult.results as unknown as OrderRow[];

  // Fetch the items for all of this page's orders in one query
  type ItemRow = { order_id: string; product_id: number; name: string; colour: string; size: string; qty: number; unit_price: number };
  let items: ItemRow[] = [];
  if (orders.length) {
    const placeholders = orders.map(() => "?").join(", ");
    ({ results: items } = await env.DB
      .prepare(
        `SELECT order_id, product_id, name, colour, size, qty, unit_price
         FROM order_items WHERE order_id IN (${placeholders}) ORDER BY id`
      )
      .bind(...orders.map((o) => o.id))
      .all<ItemRow>());
  }

  return json({
    page,
    totalPages: Math.max(1, Math.ceil(total / ORDERS_PER_PAGE)),
    totalOrders: total,
    orders: orders.map((o) => ({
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
    })),
  });
}

export async function handleAdmin(request: Request, env: Env, url: URL): Promise<Response> {
  const auth = await requireAdmin(request, env);
  if (!auth.ok) return auth.response;

  const { pathname } = url;
  const method = request.method;

  if (pathname === "/api/admin/me" && method === "GET") return json({ admin: auth.admin });

  if (pathname === "/api/admin/products") {
    if (method === "GET") return listProducts(env);
    if (method === "POST") return createProduct(request, env);
  }

  const productMatch = pathname.match(/^\/api\/admin\/products\/(\d+)$/);
  if (productMatch && method === "PATCH") return updateProduct(request, env, Number(productMatch[1]));

  if (pathname === "/api/admin/orders" && method === "GET") return listOrders(url, env);

  return json({ error: "Not found" }, 404);
}
