/// <reference types="vitest" />
import { describe, expect, it } from "vitest";
import {
  isSupportedUniversityDomain,
  sanitizeEmailPrefix,
  validateEmailPrefix,
} from "./emailValidation";

describe("sanitizeEmailPrefix", () => {
  it("removes everything from the first @ onward", () => {
    expect(sanitizeEmailPrefix("misbahah@ualberta.ca")).toBe("misbahah");
  });

  it("trims surrounding whitespace", () => {
    expect(sanitizeEmailPrefix("  user.name ")).toBe("user.name");
  });

  it("handles multiple @ symbols by keeping the first segment only", () => {
    expect(sanitizeEmailPrefix("foo@@bar.com")).toBe("foo");
  });
});

describe("validateEmailPrefix", () => {
  it("accepts a valid prefix", () => {
    expect(validateEmailPrefix("valid.user+alias")).toBeNull();
  });

  it("rejects empty prefixes", () => {
    expect(validateEmailPrefix("")).toBe("Please enter your email username");
  });

  it("rejects prefixes longer than 64 characters", () => {
    const longPrefix = "a".repeat(65);
    expect(validateEmailPrefix(longPrefix)).toBe("Email username must be 64 characters or fewer");
  });

  it("rejects prefixes with invalid characters", () => {
    expect(validateEmailPrefix("invalid space")).toBe("Email username contains invalid characters");
  });

  it("rejects prefixes with a leading dot", () => {
    expect(validateEmailPrefix(".hidden")).toBe("Email username cannot start or end with a dot");
  });

  it("rejects prefixes with consecutive dots", () => {
    expect(validateEmailPrefix("double..dot")).toBe(
      "Email username cannot contain consecutive dots",
    );
  });
});

describe("isSupportedUniversityDomain", () => {
  const domains = ["ualberta.ca", "uwaterloo.ca"];

  it("returns true for a domain in the supported list", () => {
    expect(isSupportedUniversityDomain("ualberta.ca", domains)).toBe(true);
  });

  it("uses case-insensitive comparison", () => {
    expect(isSupportedUniversityDomain("UWATERLOO.CA", domains)).toBe(true);
  });

  it("returns false for unsupported domains", () => {
    expect(isSupportedUniversityDomain("unknown.edu", domains)).toBe(false);
  });
});
