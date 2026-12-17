import { describe, expect, it } from "vitest";
import { secondsUntilReset, visitorKey } from "./usage";

describe("visitorKey", () => {
  it("never contains the IP address itself", async () => {
    const key = await visitorKey("203.0.113.7", "2026-12-17");
    expect(key).toMatch(/^ip:[0-9a-f]{32}$/);
    expect(key).not.toContain("203");
  });

  it("is the same for one visitor on one day", async () => {
    expect(await visitorKey("203.0.113.7", "2026-12-17")).toBe(await visitorKey("203.0.113.7", "2026-12-17"));
  });

  it("changes from day to day, so visitors can't be tracked over time", async () => {
    expect(await visitorKey("203.0.113.7", "2026-12-17")).not.toBe(await visitorKey("203.0.113.7", "2026-12-18"));
  });

  it("is different for different visitors", async () => {
    expect(await visitorKey("203.0.113.7", "2026-12-17")).not.toBe(await visitorKey("203.0.113.8", "2026-12-17"));
  });
});

describe("secondsUntilReset", () => {
  it("counts down to midnight UTC", () => {
    expect(secondsUntilReset(new Date("2026-12-17T23:59:00Z"))).toBe(60);
    expect(secondsUntilReset(new Date("2026-12-17T00:00:00Z"))).toBe(86_400);
  });
});
