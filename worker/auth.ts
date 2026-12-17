// Who is signed in (customers), and who is allowed to use /api/admin/*.
// 1. The browser sends the Clerk session token as "Authorization: Bearer <token>".
// 2. Clerk's library checks the token's signature and expiry, and that it was made for this site.
// 3. We look up the user's VERIFIED email addresses and compare them with the ADMIN_EMAILS secret.
// Anything missing or wrong means "no": the admin API never opens by accident.
import type { ClerkClient } from "@clerk/backend";
import type { Env } from "./shared";

export interface Admin {
  userId: string;
  email: string;
}

export type AdminCheck = { ok: true; admin: Admin } | { ok: false; response: Response };

// Tokens are only accepted if they were created on one of these sites
const AUTHORIZED_PARTIES = [
  "https://dripgalore.fsdportfolio.com",
  "http://localhost:5173", // npm run dev
  "http://localhost:5180", // Playwright tests
];

// Remember each user's admin status for a few minutes, so we don't ask Clerk on every request
const CACHE_MS = 5 * 60 * 1000;
const adminCache = new Map<string, { email: string | null; until: number }>();

const refuse = (status: number, error: string): AdminCheck => ({
  ok: false,
  response: Response.json({ error }, { status, headers: { "Cache-Control": "no-store" } }),
});

export const parseAllowList = (value: string | undefined): string[] =>
  (value ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);

async function adminEmailFor(clerk: ClerkClient, userId: string, allowList: string[]): Promise<string | null> {
  const cached = adminCache.get(userId);
  if (cached && cached.until > Date.now()) return cached.email;

  const user = await clerk.users.getUser(userId);
  const match = user.emailAddresses.find(
    (e) => e.verification?.status === "verified" && allowList.includes(e.emailAddress.toLowerCase())
  );
  const email = match?.emailAddress ?? null;
  adminCache.set(userId, { email, until: Date.now() + CACHE_MS });
  return email;
}

const clerkConfigured = (env: Env) => Boolean(env.CLERK_SECRET_KEY && env.CLERK_PUBLISHABLE_KEY);

// Check the request's Clerk session token. Returns the Clerk client and the user id (null if the
// token is missing, expired, forged or made for another site).
async function authenticate(request: Request, env: Env) {
  // Load Clerk's library only when a signed-in request arrives, so shop requests start faster
  const { createClerkClient } = await import("@clerk/backend");
  const clerk = createClerkClient({ secretKey: env.CLERK_SECRET_KEY, publishableKey: env.CLERK_PUBLISHABLE_KEY });
  const state = await clerk.authenticateRequest(request, {
    authorizedParties: AUTHORIZED_PARTIES,
    acceptsToken: "session_token",
  });
  return { clerk, userId: state.isAuthenticated ? state.toAuth().userId : null };
}

// For customer features: who is signed in, or null for a guest. Never throws, so a sign-in
// problem can't stop someone checking out as a guest.
export async function getSignedInUserId(request: Request, env: Env): Promise<string | null> {
  if (!clerkConfigured(env) || !request.headers.get("Authorization")) return null;
  try {
    return (await authenticate(request, env)).userId;
  } catch (err) {
    console.error("Clerk sign-in check failed", err);
    return null;
  }
}

export async function requireAdmin(request: Request, env: Env): Promise<AdminCheck> {
  const allowList = parseAllowList(env.ADMIN_EMAILS);
  if (!clerkConfigured(env) || allowList.length === 0) {
    return refuse(503, "Admin sign-in isn't set up yet.");
  }

  const { clerk, userId } = await authenticate(request, env);
  if (!userId) return refuse(401, "Please sign in.");

  const email = await adminEmailFor(clerk, userId, allowList);
  if (!email) return refuse(403, "This account doesn't have admin access.");

  return { ok: true, admin: { userId, email } };
}
