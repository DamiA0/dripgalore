import { describe, expect, it } from "vitest";
import { checkName, checkPhone, NAME_MAX } from "./profile";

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
  it("allows it to be left blank", () => {
    expect(checkPhone("  ")).toEqual({ value: "" });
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
