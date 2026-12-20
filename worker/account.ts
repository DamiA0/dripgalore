// /api/account/*: things a signed-in CUSTOMER can see. Only ever their own data: the user id
// comes from Clerk's verified session token, never from anything the browser sends.
import { getSignedInCustomer } from "./auth";
import { ordersWithItems } from "./orders";
import type { Env, OrderRow } from "./shared";

// Plenty for a demo; older orders aren't shown
const MAX_ORDERS = 50;

const json = (data: unknown, status = 200) =>
  Response.json(data, { status, headers: { "Cache-Control": "no-store" } });

export async function handleAccount(request: Request, env: Env, url: URL): Promise<Response> {
  if (url.pathname !== "/api/account/orders") return json({ error: "Not found" }, 404);
  if (request.method !== "GET") return json({ error: "Method not allowed" }, 405);

  if (!env.CLERK_SECRET_KEY || !env.CLERK_PUBLISHABLE_KEY) return json({ error: "Sign-in isn't set up yet." }, 503);
  const customer = await getSignedInCustomer(request, env);
  if (!customer) return json({ error: "Please sign in." }, 401);
  if (!customer.complete) return json({ error: "Finish creating your account to see your orders." }, 403);
  const { userId } = customer;

  // Only completed (test) payments: a 'pending' order is a checkout that was never paid
  const { results } = await env.DB
    .prepare(
      `SELECT * FROM orders WHERE user_id = ? AND status = 'paid_test'
       ORDER BY created_at DESC, id DESC LIMIT ?`
    )
    .bind(userId, MAX_ORDERS)
    .all<OrderRow>();

  return json({ orders: await ordersWithItems(env.DB, results) });
}
