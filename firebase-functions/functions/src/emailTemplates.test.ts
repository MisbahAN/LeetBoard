import {strict as assert} from "node:assert";
import {describe, it} from "node:test";
import {buildVerificationEmail} from "./emailTemplates.js";

describe("buildVerificationEmail", () => {
  it("includes the competitive hero copy, hosted logo, and CTA", () => {
    const verificationLink = "https://leetboard.dev/verify-email?token=test";
    const result = buildVerificationEmail(verificationLink);

    assert.ok(
      result.html.includes("Claim your spot on the leaderboard"),
      "hero headline missing"
    );
    assert.ok(
      result.html.includes('src="https://leetboard.dev/leetboard_logo.png"'),
      "hosted logo missing"
    );
    assert.ok(
      result.html.includes(`href="${verificationLink}"`),
      "CTA link missing verification URL"
    );
    assert.ok(
      result.html.includes("background: linear-gradient(120deg, #ffd26f, #ffb347, #ff8c05);"),
      "CTA should use gold gradient background"
    );
    assert.ok(
      !result.html.includes("5K+ verified students"),
      "stats row should be removed"
    );
    assert.ok(
      result.html.includes("color: #ffffff;"),
      "CTA text should be white"
    );
    assert.ok(
      result.html.includes("background: #121212;"),
      "body background should match dashboard grey"
    );
    assert.ok(
      result.text.includes("Claim your spot on the leaderboard"),
      "text fallback missing hero statement"
    );
    assert.ok(
      !result.text.includes("5K+ verified students"),
      "text fallback should not mention old stats"
    );
  });
});
