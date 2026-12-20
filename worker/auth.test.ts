import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Env } from "./shared";

// Stand-in for Clerk: we choose who is "signed in" and which emails they have, so we can test
// our own allow-list rule without a real browser sign-in.
const clerk = vi.hoisted(() => ({
  signedInUserId: null as string | null,
  broken: false, // simulate Clerk being unreachable
  calls: 0,
  emails: [] as { emailAddress: string; verification: { status: string } | null }[],
  profile: {} as { firstName?: string | null; lastName?: string | null; unsafeMetadata?: Record<string, unknown> },
  getUserCalls: 0,
}));

vi.mock("@clerk/backend", () => ({
  createClerkClient: () => ({
    authenticateRequest: async () => {
      clerk.calls++;
      if (clerk.broken) throw new Error("Clerk is down");
      return clerk.signedInUserId
        ? { isAuthenticated: true, toAuth: () => ({ userId: clerk.signedInUserId }) }
        : { isAuthenticated: false };
    },
    users: {
      getUser: async () => {
        clerk.getUserCalls++;
        return { emailAddresses: clerk.emails, ...clerk.profile };
      },
    },
  }),
}));

const { getSignedInCustomer, parseAllowList, requireAdmin } = await import("./auth");

const configured = (allow = "owner@example.com"): Env =>
  ({ CLERK_SECRET_KEY: "sk_test_x", CLERK_PUBLISHABLE_KEY: "pk_test_x", ADMIN_EMAILS: allow }) as Env;
const request = () =>
  new Request("https://dripgalore.fsdportfolio.com/api/admin/me", { headers: { Authorization: "Bearer token" } });
const verified = (emailAddress: string) => ({ emailAddress, verification: { status: "verified" } });

// Each test signs in as a different user id, so the 5-minute admin cache can't leak between tests
let userCounter = 0;
const signInAs = (...emails: { emailAddress: string; verification: { status: string } | null }[]) => {
  clerk.signedInUserId = `user_${++userCounter}`;
  clerk.emails = emails;
};

async function statusFor(env: Env) {
  const result = await requireAdmin(request(), env);
  return result.ok ? 200 : result.response.status;
}

beforeEach(() => {
  clerk.signedInUserId = null;
  clerk.emails = [];
  clerk.broken = false;
  clerk.calls = 0;
  clerk.profile = {};
  clerk.getUserCalls = 0;
});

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
  it("refuses everyone while Clerk isn't configured (503)", async () => {
    signInAs(verified("owner@example.com"));
    expect(await statusFor({} as Env)).toBe(503);
  });

  it("refuses when the allow-list is empty, even with Clerk keys (503)", async () => {
    signInAs(verified("owner@example.com"));
    expect(await statusFor(configured(" , "))).toBe(503);
  });

  it("refuses anyone who isn't signed in (401)", async () => {
    expect(await statusFor(configured())).toBe(401);
  });

  it("refuses a signed-in customer whose email isn't on the list (403)", async () => {
    signInAs(verified("customer@example.com"));
    expect(await statusFor(configured())).toBe(403);
  });

  it("refuses the admin's email if it hasn't been verified (403)", async () => {
    signInAs({ emailAddress: "owner@example.com", verification: { status: "unverified" } });
    expect(await statusFor(configured())).toBe(403);
    signInAs({ emailAddress: "owner@example.com", verification: null });
    expect(await statusFor(configured())).toBe(403);
  });

  it("doesn't accept a look-alike email", async () => {
    signInAs(verified("owner@example.com.evil.test"), verified("xowner@example.com"));
    expect(await statusFor(configured())).toBe(403);
  });

  it("lets in the admin, ignoring capital letters", async () => {
    signInAs(verified("customer@example.com"), verified("Owner@Example.com"));
    const result = await requireAdmin(request(), configured("OWNER@example.com"));
    expect(result).toEqual({ ok: true, admin: { userId: clerk.signedInUserId, email: "Owner@Example.com" } });
  });
});

describe("getSignedInCustomer", () => {
  const finished = { firstName: "Sam", lastName: "Smith", unsafeMetadata: { phone: "07700900123" } };

  it("gives a finished customer's id, whatever their email", async () => {
    signInAs(verified("customer@example.com"));
    clerk.profile = finished;
    expect(await getSignedInCustomer(request(), configured())).toEqual({ userId: clerk.signedInUserId, complete: true });
  });

  it("marks an account without a name or phone number as not finished", async () => {
    signInAs(verified("customer@example.com"));
    clerk.profile = { firstName: "Sam", lastName: "Smith" }; // e.g. just signed up with Google
    expect(await getSignedInCustomer(request(), configured())).toEqual({ userId: clerk.signedInUserId, complete: false });
    clerk.profile = { ...finished, firstName: null };
    expect((await getSignedInCustomer(request(), configured()))?.complete).toBe(false);
  });

  it("notices straight away when an account is finished, then remembers it", async () => {
    signInAs(verified("customer@example.com"));
    expect((await getSignedInCustomer(request(), configured()))?.complete).toBe(false);
    clerk.profile = finished;
    expect((await getSignedInCustomer(request(), configured()))?.complete).toBe(true);
    expect((await getSignedInCustomer(request(), configured()))?.complete).toBe(true);
    expect(clerk.getUserCalls).toBe(2); // the third check was remembered
  });

  it("is null for a guest with no token, without asking Clerk", async () => {
    const guest = new Request("https://dripgalore.fsdportfolio.com/api/checkout", { method: "POST" });
    expect(await getSignedInCustomer(guest, configured())).toBeNull();
    expect(clerk.calls).toBe(0);
  });

  it("is null for an invalid or expired token", async () => {
    expect(await getSignedInCustomer(request(), configured())).toBeNull();
  });

  it("is null when Clerk isn't configured", async () => {
    signInAs(verified("customer@example.com"));
    expect(await getSignedInCustomer(request(), {} as Env)).toBeNull();
  });

  it("treats a Clerk outage as a guest instead of failing checkout", async () => {
    signInAs(verified("customer@example.com"));
    clerk.broken = true;
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await getSignedInCustomer(request(), configured())).toBeNull();
  });
});
