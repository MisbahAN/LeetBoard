const LOGO_URL = "https://leetboard.dev/leetboard_logo.png";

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
        background: #121212;
        font-family: 'Barlow Semi Condensed', 'Montserrat', 'Outfit', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
        color: #fefefe;
      }
      .email-wrapper {
        max-width: 640px;
        margin: 0 auto;
      }
      .card {
        background: #1d1d1d;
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
        text-align: center;
        margin-bottom: 24px;
      }
      .logo img {
        width: 72px;
        height: 72px;
        display: block;
        margin: 0 auto 8px;
      }
      .logo span {
        display: block;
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
        background: linear-gradient(120deg, #ffd26f, #ffb347, #ff8c05);
        color: #ffffff;
        font-weight: 700;
        text-decoration: none;
        border-radius: 999px;
        box-shadow: 0 12px 20px rgba(255, 140, 5, 0.35);
      }
      .cta:hover {
        filter: brightness(1.05);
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
          display: inline-block;
          width: auto;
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
            <img src="${LOGO_URL}" alt="LeetBoard logo" />
            <span>LeetBoard</span>
          </div>
          <div class="eyebrow">University verified access</div>
          <h1>Claim your spot on the leaderboard</h1>
          <p>Verify your university email to unlock uni-only brackets, streak tracking, and your shot at the #1 ranking on LeetBoard.</p>
          <a href="${verificationLink}" class="cta">Verify Email</a>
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
    "This link expires in 15 minutes.",
    "If you didn’t request this verification, you can ignore this email."
  ].join("\n");

  return { html, text };
}
