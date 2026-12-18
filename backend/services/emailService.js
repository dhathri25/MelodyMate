const RESEND_EMAILS_ENDPOINT = "https://api.resend.com/emails";

export const isResendConfigured = () =>
  Boolean(process.env.RESEND_API_KEY && process.env.RESEND_API_KEY.trim());

export const resolveFrontendBaseUrl = () => {
  const configured = process.env.FRONTEND_URL?.trim();
  if (configured) return configured.replace(/\/+$/, "");

  const corsOrigins = process.env.CORS_ORIGIN?.split(",")
    .map((o) => o.trim().replace(/\/+$/, ""))
    .filter(Boolean);
  if (corsOrigins && corsOrigins.length > 0) {
    return corsOrigins[0];
  }

  return "https://frontend-sigma-ruby-21.vercel.app";
};

/**
 * Send a mobile-friendly password reset email through Resend REST API.
 * Never logs API keys, email addresses, or reset tokens.
 */
export const sendPasswordResetEmail = async (
  { toEmail, fullName, resetUrl },
  fetchImpl = globalThis.fetch
) => {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    const error = new Error("Email service is not configured on the server");
    error.statusCode = 503;
    throw error;
  }

  const fromEmail =
    process.env.RESEND_FROM_EMAIL?.trim() ||
    "MelodyMate <onboarding@resend.dev>";

  const safeName = String(fullName || "there").replace(/[<>]/g, "");

  const html = `<!DOCTYPE html>
<html lang="en">
  <body style="margin:0;padding:0;background-color:#0f172a;font-family:Arial,Helvetica,sans-serif;color:#e2e8f0;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:24px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:480px;background-color:#1e293b;border-radius:12px;border:1px solid #334155;overflow:hidden;">
            <tr>
              <td style="padding:24px;text-align:center;background-color:#111827;border-bottom:1px solid #334155;">
                <h1 style="margin:0;font-size:22px;color:#ffd700;">MelodyMate</h1>
                <p style="margin:6px 0 0;font-size:13px;color:#94a3b8;">Password Reset Request</p>
              </td>
            </tr>
            <tr>
              <td style="padding:24px;">
                <p style="margin:0 0 14px;font-size:15px;line-height:1.5;color:#f8fafc;">Hi ${safeName},</p>
                <p style="margin:0 0 18px;font-size:14px;line-height:1.6;color:#cbd5e1;">
                  We received a request to reset the password for your MelodyMate account. Click the button below to choose a new password. This link will expire in <strong>15 minutes</strong> and can only be used once.
                </p>
                <div style="text-align:center;margin:24px 0;">
                  <a href="${resetUrl}" style="display:inline-block;padding:12px 24px;background-color:#ffd700;color:#111827;font-weight:700;font-size:14px;text-decoration:none;border-radius:8px;">
                    Reset Password
                  </a>
                </div>
                <p style="margin:0 0 12px;font-size:12px;line-height:1.5;color:#94a3b8;">
                  If you didn't request this password reset, you can safely ignore this email. Your password will remain unchanged.
                </p>
                <p style="margin:16px 0 0;font-size:11px;line-height:1.5;color:#64748b;word-break:break-all;">
                  If the button doesn't work, copy and paste this link into your browser:<br />
                  <a href="${resetUrl}" style="color:#93c5fd;">${resetUrl}</a>
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  const text = [
    `Hi ${safeName},`,
    "",
    "We received a request to reset your MelodyMate password.",
    "Use the link below within 15 minutes (single use only):",
    resetUrl,
    "",
    "If you didn't request this, you can safely ignore this email.",
  ].join("\n");

  const response = await fetchImpl(RESEND_EMAILS_ENDPOINT, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: fromEmail,
      to: [toEmail],
      subject: "Reset your MelodyMate password",
      html,
      text,
    }),
  });

  if (!response.ok) {
    const error = new Error("Failed to send password reset email");
    error.statusCode = 502;
    throw error;
  }

  return true;
};
