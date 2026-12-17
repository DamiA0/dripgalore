import { describe, expect, it, vi } from "vitest";
import { SITEVERIFY_URL, verifyTurnstile } from "./turnstile";

const env = { TURNSTILE_SECRET_KEY: "secret-123" };
const replyWith = (body: unknown) => vi.fn(async () => Response.json(body)) as unknown as typeof fetch;

describe("verifyTurnstile", () => {
  it("keeps the AI off when no secret is set (503), without calling Cloudflare", async () => {
    const fetcher = replyWith({ success: true });
    expect(await verifyTurnstile({}, "token", null, fetcher)).toMatchObject({ ok: false, status: 503 });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("refuses a missing, empty or oversized token (403)", async () => {
    const fetcher = replyWith({ success: true });
    for (const token of [undefined, "", 42, "x".repeat(2049)]) {
      expect(await verifyTurnstile(env, token, null, fetcher)).toMatchObject({ ok: false, status: 403 });
    }
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("sends the secret, token and visitor IP to Cloudflare and accepts a genuine token", async () => {
    const fetcher = replyWith({ success: true, action: "ask" });
    expect(await verifyTurnstile(env, "good-token", "203.0.113.7", fetcher)).toEqual({ ok: true });
    const [url, init] = (fetcher as unknown as ReturnType<typeof vi.fn>).mock.calls[0] as [string, RequestInit];
    const form = init.body as FormData;
    expect(url).toBe(SITEVERIFY_URL);
    expect([form.get("secret"), form.get("response"), form.get("remoteip")]).toEqual([
      "secret-123",
      "good-token",
      "203.0.113.7",
    ]);
  });

  it("accepts Cloudflare's test keys, which report no action", async () => {
    expect(await verifyTurnstile(env, "XXXX.DUMMY.TOKEN.XXXX", null, replyWith({ success: true, action: "" }))).toEqual({
      ok: true,
    });
  });

  it("refuses a token Cloudflare rejects, e.g. reused or expired (403)", async () => {
    const reply = { success: false, "error-codes": ["timeout-or-duplicate"] };
    expect(await verifyTurnstile(env, "old-token", null, replyWith(reply))).toMatchObject({ ok: false, status: 403 });
  });

  it("refuses a token made for a different action (403)", async () => {
    const reply = { success: true, action: "login" };
    expect(await verifyTurnstile(env, "token", null, replyWith(reply))).toMatchObject({ ok: false, status: 403 });
  });

  it("fails safe if Cloudflare can't be reached (503)", async () => {
    const fetcher = vi.fn(async () => {
      throw new Error("network down");
    }) as unknown as typeof fetch;
    expect(await verifyTurnstile(env, "token", null, fetcher)).toMatchObject({ ok: false, status: 503 });
  });
});
