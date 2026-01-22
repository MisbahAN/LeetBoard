const LOGO_DATA_URI =
  "data:image/png;base64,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";

export function buildVerificationEmail(verificationLink: string) {
  const html = `
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <style>
      body {
        margin: 0;
        padding: 32px 16px;
        background: #0f0f0f;
        font-family: 'Barlow Semi Condensed', 'Montserrat', 'Outfit', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
        color: #fefefe;
      }
      .email-wrapper {
        max-width: 640px;
        margin: 0 auto;
      }
      .card {
        background: #1c1c1c;
        border-radius: 20px;
        overflow: hidden;
        border: 1px solid rgba(255,255,255,0.08);
        box-shadow: 0 20px 60px rgba(0, 0, 0, 0.6);
      }
      .accent-bar {
        height: 4px;
        width: 80%;
        margin: 0 auto;
        border-radius: 999px;
        background: linear-gradient(100deg, #ffd26f, #ffaf1d, #ff8c05);
      }
      .content {
        padding: 48px 40px 32px;
        text-align: center;
      }
      .logo {
        display: inline-flex;
        flex-direction: column;
        align-items: center;
        gap: 8px;
        margin-bottom: 24px;
      }
      .logo img {
        width: 72px;
        height: 72px;
      }
      .logo span {
        font-weight: 600;
        font-size: 18px;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        color: #ffb347;
      }
      .eyebrow {
        font-size: 14px;
        text-transform: uppercase;
        letter-spacing: 0.2em;
        color: rgba(255, 255, 255, 0.6);
        margin-bottom: 16px;
      }
      h1 {
        font-size: 32px;
        line-height: 1.2;
        margin: 0 0 16px;
        color: #ffffff;
      }
      p {
        margin: 0 0 24px;
        color: rgba(255, 255, 255, 0.85);
        font-size: 16px;
        line-height: 1.7;
      }
      .cta {
        display: inline-block;
        margin: 16px auto 24px;
        padding: 16px 36px;
        background: linear-gradient(120deg, #ffb347, #ff8c05);
        color: #0f0f0f;
        font-weight: 700;
        text-decoration: none;
        border-radius: 999px;
        box-shadow: 0 12px 20px rgba(255, 140, 5, 0.35);
      }
      .cta:hover {
        filter: brightness(1.05);
      }
      .stats {
        display: flex;
        flex-wrap: wrap;
        justify-content: center;
        gap: 12px;
        margin: 8px 0 24px;
      }
      .pill {
        padding: 10px 18px;
        border-radius: 999px;
        background: rgba(255, 255, 255, 0.05);
        border: 1px solid rgba(255, 179, 71, 0.5);
        font-size: 14px;
        color: #ffe0b2;
      }
      .expiry {
        color: rgba(255, 255, 255, 0.65);
        font-size: 14px;
      }
      .footer {
        padding: 0 40px 40px;
        font-size: 14px;
        color: rgba(255, 255, 255, 0.6);
        text-align: center;
      }
      @media (max-width: 520px) {
        .content, .footer {
          padding: 32px 24px;
        }
        h1 {
          font-size: 26px;
        }
        .cta {
          width: 100%;
        }
      }
    </style>
  </head>
  <body>
    <div class="email-wrapper">
      <div class="card">
        <div class="accent-bar"></div>
        <div class="content">
          <div class="logo">
            <img src="${LOGO_DATA_URI}" alt="LeetBoard logo" />
            <span>LeetBoard</span>
          </div>
          <div class="eyebrow">University verified access</div>
          <h1>Claim your spot on the leaderboard</h1>
          <p>Verify your university email to unlock uni-only brackets, streak tracking, and your shot at the #1 ranking on LeetBoard.</p>
          <a href="${verificationLink}" class="cta">Verify Email</a>
          <div class="stats">
            <div class="pill">5K+ verified students</div>
            <div class="pill">Uni-only brackets</div>
            <div class="pill">Live streak tracking</div>
          </div>
          <p class="expiry">This secure link expires in 15 minutes.</p>
        </div>
        <div class="footer">
          If you didn’t request this verification, you can safely ignore this email.
        </div>
      </div>
    </div>
  </body>
</html>
`.trim();

  const text = [
    "Claim your spot on the leaderboard.",
    "",
    "Verify your university email to unlock uni-only brackets, streak tracking, and your shot at the #1 ranking.",
    "",
    `Verify now: ${verificationLink}`,
    "",
    "Highlights:",
    "- 5K+ verified students",
    "- Uni-only brackets",
    "- Live streak tracking",
    "",
    "This link expires in 15 minutes.",
    "If you didn’t request this verification, you can ignore this email."
  ].join("\n");

  return { html, text };
}
