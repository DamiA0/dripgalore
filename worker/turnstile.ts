// Cloudflare Turnstile: a free, privacy-friendly "are you a person?" check. The browser gets a
// one-time token from Cloudflare; we ask Cloudflare whether that token is genuine before letting
// the question reach Workers AI. Docs: https://developers.cloudflare.com/turnstile/
import type { Env } from "./shared";

export const SITEVERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
// Must match the action the front end sets (src/utils/turnstile.ts)
export const TURNSTILE_ACTION = "ask";

export type TurnstileCheck = { ok: true } | { ok: false; status: 403 | 503; error: string };

type SiteverifyReply = { success?: boolean; action?: string; "error-codes"?: string[] };

export async function verifyTurnstile(
  env: Pick<Env, "TURNSTILE_SECRET_KEY">,
  token: unknown,
  ip: string | null,
  fetcher: typeof fetch = fetch
): Promise<TurnstileCheck> {
  // Fail closed: with no secret we can't tell people from bots, so the AI stays off
  const secret = env.TURNSTILE_SECRET_KEY?.trim();
  if (!secret) return { ok: false, status: 503, error: "AI answers aren't set up yet." };

  // Real tokens are a few hundred characters; Cloudflare accepts up to 2048
  if (typeof token !== "string" || token.length === 0 || token.length > 2048) {
    return { ok: false, status: 403, error: "Please confirm you're not a robot." };
  }

  const form = new FormData();
  form.append("secret", secret);
  form.append("response", token);
  if (ip) form.append("remoteip", ip);

  let reply: SiteverifyReply;
  try {
    const res = await fetcher(SITEVERIFY_URL, { method: "POST", body: form });
    reply = (await res.json()) as SiteverifyReply;
  } catch {
    return { ok: false, status: 503, error: "Couldn't check you're not a robot. Please try again." };
  }

  // Tokens work once and expire after 5 minutes; Cloudflare reports both as success: false.
  // Test keys report an empty action, so only compare it when Cloudflare gives one.
  if (!reply.success || (reply.action && reply.action !== TURNSTILE_ACTION)) {
    return { ok: false, status: 403, error: "Please confirm you're not a robot." };
  }
  return { ok: true };
}
