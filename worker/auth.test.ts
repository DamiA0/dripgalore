import { describe, expect, it } from "vitest";
import { parseAllowList, requireAdmin } from "./auth";
import type { Env } from "./shared";

const env = (extra: Partial<Env> = {}) => ({ ...extra }) as Env;
const request = (headers: Record<string, string> = {}) =>
  new Request("https://dripgalore.fsdportfolio.com/api/admin/me", { headers });

describe("parseAllowList", () => {
  it("splits, trims and lower-cases the emails", () => {
    expect(parseAllowList(" Owner@Example.com , second@example.com,")).toEqual([
      "owner@example.com",
      "second@example.com",
    ]);
  });

  it("is empty when the secret is missing", () => {
    expect(parseAllowList(undefined)).toEqual([]);
  });
});

describe("requireAdmin", () => {
  it("refuses everyone while Clerk isn't configured", async () => {
    const result = await requireAdmin(request({ Authorization: "Bearer anything" }), env());
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.response.status).toBe(503);
  });

  it("refuses when there is no admin allow-list, even with Clerk keys", async () => {
    const result = await requireAdmin(
      request(),
      env({ CLERK_SECRET_KEY: "sk_test_x", CLERK_PUBLISHABLE_KEY: "pk_test_x", ADMIN_EMAILS: " , " })
    );
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.response.status).toBe(503);
  });
});
