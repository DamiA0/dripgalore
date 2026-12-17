// Who is allowed to use /api/admin/*.
// Phase 10 will check a Clerk sign-in here. Until then it refuses everyone ("fails closed"),
// so the admin API is safe even if this code reaches the live site early.
import type { Env } from "./shared";

export interface Admin {
  userId: string;
  email?: string;
}

export type AdminCheck = { ok: true; admin: Admin } | { ok: false; response: Response };

const refuse = (status: number, error: string): AdminCheck => ({
  ok: false,
  response: Response.json({ error }, { status, headers: { "Cache-Control": "no-store" } }),
});

export async function requireAdmin(request: Request, env: Env): Promise<AdminCheck> {
  // Local testing only. Needs BOTH ADMIN_DEV_BYPASS=1 in .dev.vars (never uploaded to Cloudflare)
  // AND a request to localhost, which can't happen on the live site.
  if (env.ADMIN_DEV_BYPASS === "1" && new URL(request.url).hostname === "localhost") {
    return { ok: true, admin: { userId: "local-dev" } };
  }

  // TODO Phase 10 (Clerk): read "Authorization: Bearer <session token>", verify it with Clerk,
  // then allow only the user on the admin allow-list. Return 401 for no/invalid token, 403 if not allowed.
  return refuse(503, "Admin sign-in isn't set up yet.");
}
