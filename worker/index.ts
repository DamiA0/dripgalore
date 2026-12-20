// DripGalore back end (Cloudflare Worker). Handles everything under /api/.
import Stripe from "stripe";
import { FAQS } from "../src/data/faq";
import { handleAccount } from "./account";
import { handleAdmin } from "./admin";
import { getSignedInCustomer } from "./auth";
import { type Env, type OrderRow, type ProductRow, clean, toProduct } from "./shared";
import { claimAiRequest, secondsUntilReset } from "./usage";
import { verifyTurnstile } from "./turnstile";

const MODEL = "@cf/meta/llama-3.1-8b-instruct-fp8-fast";
const MAX_QUESTION_LENGTH = 300;
const MAX_BASKET_LINES = 20;
// Must match src/utils/basket.ts
const FREE_DELIVERY_FROM = 5000;
const DELIVERY_FEE = 399;

const formatPrice = (pence: number) => `£${(pence / 100).toFixed(2)}`;
const capitalise = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function stripeClient(env: Env): Stripe {
  return new Stripe(env.STRIPE_SECRET_KEY, { httpClient: Stripe.createFetchHttpClient() });
}

// ================= PRODUCTS =================

async function handleProducts(env: Env): Promise<Response> {
  const { results } = await env.DB
    .prepare("SELECT * FROM products WHERE active = 1 ORDER BY id")
    .all<ProductRow>();
  return Response.json(
    { products: results.map(toProduct) },
    { headers: { "Cache-Control": "public, max-age=60" } }
  );
}

async function handleProduct(env: Env, slug: string): Promise<Response> {
  const row = await env.DB
    .prepare("SELECT * FROM products WHERE slug = ? AND active = 1")
    .bind(slug)
    .first<ProductRow>();
  if (!row) return Response.json({ error: "Product not found" }, { status: 404 });
  return Response.json({ product: toProduct(row) });
}

// ================= AI HELP =================

async function getProductById(env: Env, id: unknown): Promise<ProductRow | null> {
  const n = Number(id);
  if (!Number.isInteger(n) || n < 1) return null;
  return env.DB.prepare("SELECT * FROM products WHERE id = ? AND active = 1").bind(n).first<ProductRow>();
}

function productFactsText(p: ProductRow | null): string {
  if (!p) return "None (the customer is not viewing a product).";
  const price = p.was_price
    ? `${formatPrice(p.price)} (on sale, was ${formatPrice(p.was_price)})`
    : formatPrice(p.price);
  return [
    `Name: ${p.name}`,
    `Section: ${p.section}`,
    `Category: ${p.category}`,
    `Price: ${price}`,
    `Description: ${p.description}`,
    `Fit: ${p.fit}`,
    `Fabric: ${p.fabric}`,
    `Sizes: ${(JSON.parse(p.sizes) as string[]).join(", ")}`,
    `Colours: ${(JSON.parse(p.colours) as string[]).join(", ")}`,
  ].join("\n");
}

const FAQ_TEXT = FAQS.map((f) => `Q: ${f.question}\nA: ${f.answer}`).join("\n\n");

async function handleAsk(request: Request, env: Env): Promise<Response> {
  let body: { question?: unknown; productId?: unknown; token?: unknown };
  try {
    body = (await request.json()) as { question?: unknown; productId?: unknown; token?: unknown };
  } catch {
    return Response.json({ answer: null, error: "Invalid request" }, { status: 400 });
  }

  const question = clean(body.question, MAX_QUESTION_LENGTH);
  if (question.length < 2) {
    return Response.json({ answer: null, error: "Question is empty" }, { status: 400 });
  }

  // Bot check first (Cloudflare Turnstile), so bots can't use up the daily limits below
  const ip = request.headers.get("CF-Connecting-IP");
  const human = await verifyTurnstile(env, body.token, ip);
  if (!human.ok) {
    return Response.json({ answer: null, error: human.error }, { status: human.status });
  }

  // Daily limits protect the free Workers AI allowance. When a limit is hit the website
  // simply shows its scripted fallback answer instead.
  const allowance = await claimAiRequest(env.DB, ip ?? "unknown");
  if (!allowance.ok) {
    return Response.json(
      {
        answer: null,
        limited: true,
        error: allowance.reason === "visitor"
          ? "You've reached today's limit for AI answers. Please try the Help centre."
          : "The AI assistant has reached today's limit. Please try the Help centre.",
      },
      { status: 429, headers: { "Retry-After": String(secondsUntilReset()) } }
    );
  }

  // Look the product up in OUR database: never trust product details sent by the browser
  const product = body.productId ? await getProductById(env, body.productId) : null;

  const systemPrompt = [
    "You are the friendly help assistant for DripGalore, a DEMO streetwear store built as a portfolio project by Solomon Adepoju.",
    "Nothing is really for sale and no real payments are taken (checkout uses Stripe test mode).",
    "Rules:",
    "- Answer using ONLY the facts below. If the answer is not in the facts, say you're not sure and suggest the Help centre.",
    "- Never make up prices, discounts, stock levels, delivery times or policies.",
    "- Never ask for personal or payment details.",
    "- Keep answers short: 1 to 3 sentences, plain text, British English.",
    "- Only help with shopping questions about DripGalore. Politely decline anything else.",
    "",
    "STORE FAQ:",
    FAQ_TEXT,
    "",
    "PRODUCT THE CUSTOMER IS VIEWING:",
    productFactsText(product),
  ].join("\n");

  try {
    const result = (await env.AI.run(MODEL, {
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: question },
      ],
      max_tokens: 250,
      temperature: 0.3,
    })) as { response?: string };

    const answer = result.response?.trim();
    return Response.json({ answer: answer || null, source: "ai" });
  } catch (err) {
    console.error("Workers AI error:", err);
    return Response.json({ answer: null, error: "AI unavailable" }, { status: 503 });
  }
}

// ================= CHECKOUT (Stripe test mode) =================

interface CheckoutLine {
  colour: string;
  size: string;
  qty: number;
  row: ProductRow;
}

// POST /api/checkout -> creates a pending order and a Stripe Checkout page
async function handleCheckout(request: Request, env: Env): Promise<Response> {
  // Safety: only ever run with a Stripe TEST key
  if (!env.STRIPE_SECRET_KEY?.startsWith("sk_test_")) {
    console.error("Stripe test key is missing or is not a test key");
    return Response.json({ error: "Checkout isn't set up yet." }, { status: 500 });
  }

  let body: { items?: unknown };
  try {
    body = (await request.json()) as { items?: unknown };
  } catch {
    return Response.json({ error: "Invalid request" }, { status: 400 });
  }
  if (!Array.isArray(body.items) || body.items.length === 0 || body.items.length > MAX_BASKET_LINES) {
    return Response.json({ error: "Your basket is empty or too large." }, { status: 400 });
  }

  // Load the real products from the database: never trust prices from the browser
  const { results } = await env.DB.prepare("SELECT * FROM products WHERE active = 1").all<ProductRow>();
  const byId = new Map(results.map((r) => [r.id, r]));

  const lines: CheckoutLine[] = [];
  for (const raw of body.items) {
    const item = (raw ?? {}) as Record<string, unknown>;
    const row = byId.get(Number(item.productId));
    const colour = clean(item.colour, 20);
    const size = clean(item.size, 20);
    const qty = Number(item.qty);
    const valid =
      row &&
      Number.isInteger(qty) && qty >= 1 && qty <= 10 &&
      (JSON.parse(row.colours) as string[]).includes(colour) &&
      (JSON.parse(row.sizes) as string[]).includes(size);
    if (!valid || !row) {
      return Response.json(
        { error: "Something in your basket is no longer available. Please refresh and try again." },
        { status: 400 }
      );
    }
    lines.push({ colour, size, qty, row });
  }

  const subtotal = lines.reduce((sum, l) => sum + l.row.price * l.qty, 0);
  const delivery = subtotal >= FREE_DELIVERY_FROM ? 0 : DELIVERY_FEE;
  const total = subtotal + delivery;
  const orderId = `DG-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
  // Signed-in customers with a finished account (name + phone) get the order saved to it, checked
  // with Clerk, never taken from the request body. Everyone else carries on as a guest.
  const customer = await getSignedInCustomer(request, env);
  const userId = customer?.complete ? customer.userId : null;

  // Save the order as "pending" before sending the customer to Stripe
  await env.DB.batch([
    env.DB
      .prepare("INSERT INTO orders (id, status, subtotal, delivery, total, user_id) VALUES (?, 'pending', ?, ?, ?, ?)")
      .bind(orderId, subtotal, delivery, total, userId),
    ...lines.map((l) =>
      env.DB
        .prepare(
          "INSERT INTO order_items (order_id, product_id, name, colour, size, qty, unit_price) VALUES (?, ?, ?, ?, ?, ?, ?)"
        )
        .bind(orderId, l.row.id, l.row.name, l.colour, l.size, l.qty, l.row.price)
    ),
  ]);

  const origin = new URL(request.url).origin;
  const session = await stripeClient(env).checkout.sessions.create({
    mode: "payment",
    line_items: lines.map((l) => ({
      quantity: l.qty,
      price_data: {
        currency: "gbp",
        unit_amount: l.row.price,
        product_data: {
          name: l.row.name,
          description: `Colour: ${capitalise(l.colour)} · Size: ${l.size} · Demo store, no real order`,
        },
      },
    })),
    shipping_options: [
      {
        shipping_rate_data: {
          type: "fixed_amount",
          display_name: delivery === 0 ? "Free UK delivery" : "Standard UK delivery",
          fixed_amount: { amount: delivery, currency: "gbp" },
        },
      },
    ],
    shipping_address_collection: { allowed_countries: ["GB"] },
    custom_text: {
      submit: {
        message: "DEMO STORE: Stripe test mode. Use card 4242 4242 4242 4242. No real payment is taken and nothing is sent.",
      },
    },
    client_reference_id: orderId,
    metadata: { orderId },
    success_url: `${origin}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${origin}/basket`,
  });

  await env.DB.prepare("UPDATE orders SET stripe_session_id = ? WHERE id = ?").bind(session.id, orderId).run();
  return Response.json({ url: session.url });
}

async function markPaid(env: Env, orderId: string) {
  await env.DB
    .prepare("UPDATE orders SET status = 'paid_test' WHERE id = ? AND status = 'pending'")
    .bind(orderId)
    .run();
}

// GET /api/checkout/session?session_id=... -> the order for the confirmation page
async function handleOrderLookup(url: URL, env: Env): Promise<Response> {
  const sessionId = url.searchParams.get("session_id") ?? "";
  if (!/^cs_test_[A-Za-z0-9_]+$/.test(sessionId)) {
    return Response.json({ error: "Invalid session" }, { status: 400 });
  }

  const order = await env.DB
    .prepare("SELECT * FROM orders WHERE stripe_session_id = ?")
    .bind(sessionId)
    .first<OrderRow>();
  if (!order) return Response.json({ error: "Order not found" }, { status: 404 });

  // If the webhook hasn't arrived yet, check with Stripe directly
  if (order.status !== "paid_test") {
    const session = await stripeClient(env).checkout.sessions.retrieve(sessionId);
    if (session.payment_status === "paid") {
      await markPaid(env, order.id);
      order.status = "paid_test";
    }
  }

  const { results: items } = await env.DB
    .prepare("SELECT name, colour, size, qty, unit_price FROM order_items WHERE order_id = ? ORDER BY id")
    .bind(order.id)
    .all();

  return Response.json({
    order: {
      id: order.id,
      status: order.status,
      subtotal: order.subtotal,
      delivery: order.delivery,
      total: order.total,
      createdAt: order.created_at,
    },
    items,
  });
}

// POST /api/stripe-webhook -> Stripe tells us a payment succeeded
async function handleWebhook(request: Request, env: Env): Promise<Response> {
  const signature = request.headers.get("stripe-signature");
  if (!signature) return Response.json({ error: "Missing signature" }, { status: 400 });

  const rawBody = await request.text(); // must be the raw text for the signature check
  let event: Stripe.Event;
  try {
    event = await stripeClient(env).webhooks.constructEventAsync(
      rawBody,
      signature,
      env.STRIPE_WEBHOOK_SECRET,
      undefined,
      Stripe.createSubtleCryptoProvider()
    );
  } catch (err) {
    console.error("Webhook signature check failed:", err);
    return Response.json({ error: "Invalid signature" }, { status: 400 });
  }

  if (event.type === "checkout.session.completed") {
    const session = event.data.object as Stripe.Checkout.Session;
    const orderId = session.metadata?.orderId;
    if (orderId && session.payment_status === "paid") await markPaid(env, orderId);
  }

  return Response.json({ received: true });
}

// ================= ROUTER =================

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const { pathname } = url;
    const method = request.method;

    try {
      if (pathname === "/api/health") {
        return Response.json({ ok: true, service: "dripgalore-api", time: new Date().toISOString() });
      }

      if (pathname === "/api/products" && method === "GET") return await handleProducts(env);

      const productMatch = pathname.match(/^\/api\/products\/([a-z0-9-]+)$/);
      if (productMatch && method === "GET") return await handleProduct(env, productMatch[1]);

      if (pathname === "/api/ask") {
        if (method !== "POST") {
          return Response.json({ error: "Method not allowed" }, { status: 405, headers: { Allow: "POST" } });
        }
        return await handleAsk(request, env);
      }

      if (pathname === "/api/checkout" && method === "POST") return await handleCheckout(request, env);
      if (pathname === "/api/checkout/session" && method === "GET") return await handleOrderLookup(url, env);
      if (pathname === "/api/stripe-webhook" && method === "POST") return await handleWebhook(request, env);
      if (pathname.startsWith("/api/admin/")) return await handleAdmin(request, env, url);
      if (pathname.startsWith("/api/account/")) return await handleAccount(request, env, url);

      return Response.json({ error: "Not found" }, { status: 404 });
    } catch (err) {
      console.error("API error:", err);
      return Response.json({ error: "Something went wrong. Please try again." }, { status: 500 });
    }
  },
} satisfies ExportedHandler<Env>;