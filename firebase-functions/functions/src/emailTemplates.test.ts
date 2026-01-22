import {strict as assert} from "node:assert";
import {describe, it} from "node:test";
import {buildVerificationEmail} from "./emailTemplates.js";

describe("buildVerificationEmail", () => {
  it("includes the competitive hero copy, stats, and CTA", () => {
    const verificationLink = "https://leetboard.dev/verify-email?token=test";
    const result = buildVerificationEmail(verificationLink);

    assert.ok(
      result.html.includes("Claim your spot on the leaderboard"),
      "hero headline missing"
    );
    assert.ok(
      result.html.includes("data:image/png;base64,"),
      "logo data URI missing"
    );
    assert.ok(
      result.html.includes("5K+ verified students"),
      "stats row missing verified students"
    );
    assert.ok(
      result.html.includes("Uni-only brackets"),
      "stats row missing brackets stat"
    );
    assert.ok(
      result.html.includes("Live streak tracking"),
      "stats row missing streak stat"
    );
    assert.ok(
      result.html.includes(`href="${verificationLink}"`),
      "CTA link missing verification URL"
    );
    assert.ok(
      result.text.includes("Claim your spot on the leaderboard"),
      "text fallback missing hero statement"
    );
    assert.ok(
      result.text.includes("5K+ verified students"),
      "text fallback missing stats"
    );
  });
});
