import { describe, expect, it } from "vitest";
import { checkEmail, checkName, checkPassword, checkPhone, isProfileComplete, NAME_MAX, phoneOf } from "./profile";

describe("checkName", () => {
  it("accepts normal names and tidies spaces", () => {
    expect(checkName("  Solomon ", "first name")).toEqual({ value: "Solomon" });
    expect(checkName("Mary-Jane  O'Neil", "surname")).toEqual({ value: "Mary-Jane O'Neil" });
    expect(checkName("Adébáyọ̀", "surname")).toEqual({ value: "Adébáyọ̀" });
  });

  it("rejects blank, too long and odd characters", () => {
    expect(checkName("   ", "first name")).toEqual({ error: "Enter your first name." });
    expect(checkName("a".repeat(NAME_MAX + 1), "surname")).toHaveProperty("error");
    expect(checkName("<script>", "surname")).toHaveProperty("error");
    expect(checkName("R2D2", "first name")).toHaveProperty("error");
    expect(checkName("-Sam", "first name")).toHaveProperty("error");
  });
});

describe("checkPhone", () => {
  it("is required", () => {
    expect(checkPhone("  ")).toEqual({ error: "Enter your phone number." });
  });

  it("accepts UK and international numbers, removing spacing", () => {
    expect(checkPhone("07700 900123")).toEqual({ value: "07700900123" });
    expect(checkPhone("+44 (0)7700-900.123")).toEqual({ value: "+4407700900123" });
    expect(checkPhone("+1 202 555 0143")).toEqual({ value: "+12025550143" });
  });

  it("rejects things that aren't phone numbers", () => {
    expect(checkPhone("12345")).toHaveProperty("error");
    expect(checkPhone("0770090012345678")).toHaveProperty("error");
    expect(checkPhone("call me")).toHaveProperty("error");
    expect(checkPhone("07700+900123")).toHaveProperty("error");
  });
});

describe("checkEmail", () => {
  it("accepts a normal address, trimmed", () => {
    expect(checkEmail(" sam@example.co.uk ")).toEqual({ value: "sam@example.co.uk" });
  });

  it("rejects blank and malformed addresses", () => {
    expect(checkEmail("")).toEqual({ error: "Enter your email address." });
    for (const bad of ["sam", "sam@", "sam@example", "sam smith@example.com", "@example.com"]) {
      expect(checkEmail(bad)).toHaveProperty("error");
    }
  });
});

describe("checkPassword", () => {
  it("needs 8 to 72 characters", () => {
    expect(checkPassword("")).toEqual({ error: "Enter a password." });
    expect(checkPassword("short")).toHaveProperty("error");
    expect(checkPassword("a".repeat(73))).toHaveProperty("error");
    expect(checkPassword("long enough")).toEqual({ value: "long enough" });
  });
});

describe("isProfileComplete", () => {
  const full = { firstName: "Sam", lastName: "Smith", unsafeMetadata: { phone: "07700900123" } };

  it("is true with both names and a valid phone number", () => {
    expect(isProfileComplete(full)).toBe(true);
  });

  it("is false if anything is missing or the phone is invalid", () => {
    expect(isProfileComplete(null)).toBe(false);
    expect(isProfileComplete({ ...full, firstName: null })).toBe(false);
    expect(isProfileComplete({ ...full, lastName: "  " })).toBe(false);
    expect(isProfileComplete({ ...full, unsafeMetadata: {} })).toBe(false);
    expect(isProfileComplete({ ...full, unsafeMetadata: { phone: 7700900123 } })).toBe(false);
    expect(isProfileComplete({ ...full, unsafeMetadata: { phone: "not a phone" } })).toBe(false);
  });

  it("reads the phone number safely", () => {
    expect(phoneOf(undefined)).toBe("");
    expect(phoneOf({ phone: "07700900123" })).toBe("07700900123");
  });
});
