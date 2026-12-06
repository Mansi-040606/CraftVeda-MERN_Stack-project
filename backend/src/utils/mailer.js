import nodemailer from 'nodemailer';
import ApiError from './ApiError.js';

// WHERE USED: controllers/passwordResetController.js (sendOtpEmail,
// isMailerHealthy, redactMailerSecrets), middleware/errorHandler.js
// (redactMailerSecrets), server.js (verifyMailer at startup).
// HOW USED: sends password-reset OTP emails over SMTP, tracks SMTP health so
// forgot-password can answer a uniform 503, and redacts credentials from any
// text that is logged.

// HOW USED: reads SMTP_* vars from process.env only and never logs them.
export const isSmtpConfigured = () =>
  Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS && process.env.MAIL_FROM);

// HOW USED: module-level health flag — false once verify() or an auth/connection
// send failure proves SMTP unusable, true again after a successful send.
let mailerHealthy = true;
export const isMailerHealthy = () => mailerHealthy;

// HOW USED: strips SMTP username/password out of text about to be logged —
// SMTP errors can echo the username in their response line.
export const redactMailerSecrets = (text) => {
  let out = String(text ?? '');
  const pass = process.env.SMTP_PASS;
  const user = process.env.SMTP_USER;
  if (pass) out = out.split(pass).join('[redacted]');
  if (user) out = out.split(user).join('[redacted]');
  return out;
};

// HOW USED: error codes that prove the connection/auth path (not a content
// problem) — these flip mailerHealthy off.
const CONNECTION_OR_AUTH_CODES = new Set([
  'EAUTH', 'ECONNECTION', 'ECONNREFUSED', 'ECONNRESET', 'ETIMEDOUT',
  'ESOCKET', 'EPIPE', 'EHOSTUNREACH', 'ENOTFOUND', 'EDNS'
]);
const isConnectionOrAuthError = (err) =>
  CONNECTION_OR_AUTH_CODES.has(String(err?.code || ''));

// HOW USED: test-only env hooks (mirrors GOOGLE_TOKEN_MOCK / CLOUDINARY_MOCK);
// never set in production. MAILER_MOCK_VERIFY_FAIL=1 fails startup verify();
// MAILER_MOCK_FAIL='a@b=EAUTH,...' fails the FIRST send to each listed address.
const mockFailCodes = () => {
  const map = new Map();
  for (const entry of String(process.env.MAILER_MOCK_FAIL || '').split(',')) {
    const [email, code] = entry.split('=');
    if (email && code) map.set(email.trim().toLowerCase(), code.trim());
  }
  return map;
};

const mockFiredOnce = new Set();
// HOW USED: returns a one-shot SMTP-like error for mocked addresses so tests
// can prove server-side logs redact credentials.
const mockSendFailure = (email) => {
  const key = String(email).toLowerCase();
  const code = mockFailCodes().get(key);
  if (!code || mockFiredOnce.has(key)) return null;
  mockFiredOnce.add(key);
  // HOW USED: real SMTP auth rejections quote the username — include it so
  // tests can prove redactMailerSecrets strips it from logs.
  const message = code === 'EAUTH'
    ? `535 5.7.8 <${process.env.SMTP_USER || 'unknown-user'}>: Username and Password not accepted. Learn more at https://support.google.com/mail/answer/6592`
    : '451-4.3.0 Temporary local problem while sending. Please try again later.';
  const err = new Error(message);
  err.code = code;
  err.response = `${code === 'EAUTH' ? '535 5.7.8 Username and Password not accepted' : '451 4.3.0 Temporary local problem'} for ${key}`;
  return err;
};

let transporter;
// HOW USED: lazy singleton nodemailer transport; bounded timeouts so an
// unreachable SMTP host can never hang the server for minutes.
const getTransporter = () => {
  if (!transporter) {
    const port = Number(process.env.SMTP_PORT || 587);
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: port === 465,
      connectionTimeout: 5000,
      greetingTimeout: 5000,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS
      }
    });
  }
  return transporter;
};

// WHERE USED: server.js — awaited once before app.listen().
// HOW USED: one-shot SMTP health check; never throws, logs a single redacted
// warning on failure and flags mailerHealthy false.
export const verifyMailer = async () => {
  try {
    if (process.env.MAILER_MOCK_VERIFY_FAIL) {
      mailerHealthy = false;
      console.warn('[mailer] SMTP not usable: mock verify failure (MAILER_MOCK_VERIFY_FAIL)');
      return;
    }
    // HOW USED: E2E/test runs must never open a real SMTP connection.
    if (process.env.NODE_ENV === 'test') return;
    if (!isSmtpConfigured()) {
      // HOW USED: development keeps the print-the-code fallback; production
      // cannot send at all, so flag the mailer unhealthy immediately.
      if (process.env.NODE_ENV === 'production') {
        mailerHealthy = false;
        console.warn('[mailer] SMTP not usable: SMTP is not configured');
      }
      return;
    }
    await getTransporter().verify();
    mailerHealthy = true;
  } catch (err) {
    mailerHealthy = false;
    const reason = redactMailerSecrets(err?.code ? `${err.code}: ${err.message}` : err?.message);
    console.warn(`[mailer] SMTP not usable: ${reason}`);
  }
};

// HOW USED: builds the plain-text + branded HTML OTP email payload.
const buildMail = (email, otp) => ({
  from: process.env.MAIL_FROM,
  to: email,
  subject: 'Your CraftVeda verification code',
  text: [
    'Your CraftVeda verification code',
    '',
    `${otp}`,
    '',
    'This code is valid for 10 minutes.',
    'If you did not request this code, you can safely ignore this email — your password will not change.',
    '',
    '— Team CraftVeda'
  ].join('\n'),
  html: `<!doctype html>
<html>
  <body style="margin:0;padding:0;background-color:#FAF6EF;font-family:Georgia,'Times New Roman',serif;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#FAF6EF;padding:24px 0;">
      <tr><td align="center">
        <table role="presentation" width="100%" style="max-width:480px;background-color:#FFFFFF;border:1px solid #E9DFCD;border-radius:8px;overflow:hidden;">
          <tr><td style="background-color:#B4553C;padding:20px 28px;">
            <span style="font-size:22px;color:#FFFFFF;">&#127917; CraftVeda</span>
          </td></tr>
          <tr><td style="padding:28px;">
            <h1 style="margin:0 0 8px;font-size:20px;color:#2B1A12;">Your CraftVeda verification code</h1>
            <p style="margin:0 0 20px;font-size:14px;color:#5B4636;font-family:Arial,Helvetica,sans-serif;">
              Enter this code to continue resetting your password.
            </p>
            <p style="margin:0 0 20px;text-align:center;">
              <span style="display:inline-block;font-size:40px;font-weight:bold;letter-spacing:10px;color:#93402A;background-color:#F3E2D8;border:1px dashed #B4553C;border-radius:6px;padding:14px 24px;font-family:Arial,Helvetica,sans-serif;">
                ${otp}
              </span>
            </p>
            <p style="margin:0 0 6px;font-size:14px;color:#5B4636;font-family:Arial,Helvetica,sans-serif;">
              This code is <strong>valid for 10 minutes</strong>.
            </p>
            <p style="margin:0;font-size:13px;color:#7A6553;font-family:Arial,Helvetica,sans-serif;">
              If you did not request this code, you can safely ignore this email &mdash; your password will not change.
            </p>
          </td></tr>
          <tr><td style="background-color:#F2EADC;padding:14px 28px;">
            <p style="margin:0;font-size:12px;color:#7A6553;font-family:Arial,Helvetica,sans-serif;">
              &copy; CraftVeda &mdash; heritage crafts, directly from artisans.
            </p>
          </td></tr>
        </table>
      </td></tr>
    </table>
  </body>
</html>`
});

// WHERE USED: passwordResetController.js forgot-password flow (and tests).
// HOW USED: sends the 6-digit OTP — SMTP configured → sendMail (OTP never
// logged); SMTP missing + development → print OTP locally; missing +
// production → uniform 503 ApiError. Auth/connection errors flip
// mailerHealthy off; success flips it on. Returns true when handed to SMTP.
export const sendOtpEmail = async (email, otp) => {
  const mock = mockSendFailure(email);
  if (mock) {
    if (isConnectionOrAuthError(mock)) mailerHealthy = false;
    throw mock;
  }

  if (!isSmtpConfigured()) {
    if (process.env.NODE_ENV === 'production') {
      mailerHealthy = false;
      throw new ApiError(503, 'Email service is temporarily unavailable. Please try again later.');
    }
    console.warn('[mailer] SMTP is not configured (SMTP_HOST / SMTP_USER / SMTP_PASS / MAIL_FROM are empty).');
    console.warn('[mailer] Not in production — printing the code below so the flow can be tested locally.');
    console.log(`[mailer] OTP for ${email}: ${otp}`);
    mailerHealthy = true; // HOW USED: print fallback "sent" the code — healthy by definition
    return false;
  }

  try {
    await getTransporter().sendMail(buildMail(email, otp));
  } catch (err) {
    if (isConnectionOrAuthError(err)) mailerHealthy = false;
    throw err;
  }
  mailerHealthy = true;
  return true;
};

export default sendOtpEmail;
