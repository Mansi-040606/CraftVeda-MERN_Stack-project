import crypto from 'crypto';
import User from '../models/User.js';
import ApiError from '../utils/ApiError.js';
import catchAsync from '../utils/catchAsync.js';
import { sendOtpEmail, isMailerHealthy, redactMailerSecrets } from '../utils/mailer.js';

// HOW USED: rate-limit and lifetime windows for the OTP reset flow.
const OTP_TTL_MS = 10 * 60 * 1000;
const RESEND_COOLDOWN_MS = 60 * 1000;
const REQUEST_WINDOW_MS = 60 * 60 * 1000;
const MAX_REQUESTS_PER_HOUR = 5;
const MAX_VERIFY_ATTEMPTS = 5;
const RESET_TOKEN_TTL_MS = 10 * 60 * 1000;

// HOW USED: identical response whether or not the email exists — prevents
// account enumeration on forgot-password.
const GENERIC_MESSAGE =
  'If an account exists for that email, a 6-digit verification code has been sent. It is valid for 10 minutes.';

// HOW USED: one message for every verify failure (unknown email, wrong code,
// expired, locked) so probing verify-otp cannot reveal whether an account exists.
const VERIFY_FAILURE_MESSAGE = 'Invalid or expired verification code';

// HOW USED: uniform answer while SMTP is broken — sent for every email so the
// 503 itself never reveals whether an account exists.
const MAIL_DOWN_MESSAGE = 'Email service is temporarily unavailable. Please try again later.';

// HOW USED: the OTP is stored only as an HMAC keyed with a server secret, so a
// database leak cannot be brute-forced down to the 6-digit code offline.
const otpSecret = () => process.env.JWT_SECRET || 'craftveda-otp-dev-secret';
const hashOtp = (otp) => crypto.createHmac('sha256', otpSecret()).update(String(otp)).digest('hex');
const hashToken = (token) => crypto.createHash('sha256').update(String(token)).digest('hex');

// HOW USED: constant-time compare of two equal-length hex digests.
const digestsMatch = (a, b) => {
  const bufA = Buffer.from(String(a));
  const bufB = Buffer.from(String(b));
  if (bufA.length !== bufB.length || bufA.length === 0) return false;
  return crypto.timingSafeEqual(bufA, bufB);
};

const normalizeEmail = (email) => String(email).toLowerCase().trim();

// WHERE USED: POST /api/auth/forgot-password — first step of /forgot-password.
// HOW USED: returns the same generic 200 for every email; when mail is healthy
// and rate limits allow, stores an HMAC'd 6-digit OTP and emails it — rolling
// back the write if the send fails.
export const forgotPassword = catchAsync(async (req, res) => {
  if (!isMailerHealthy()) {
    throw new ApiError(503, MAIL_DOWN_MESSAGE);
  }

  const email = normalizeEmail(req.body.email);

  // QUERY: main — find the account for this email (existence never leaked).
  const user = await User.findOne({ email });

  if (user && user.status !== 'BLOCKED') {
    const now = Date.now();
    const lastSent = user.passwordResetOtpLastSentAt?.getTime() || 0;
    const windowStart = user.passwordResetOtpWindowStart?.getTime() || 0;
    const windowExpired = windowStart === 0 || now - windowStart >= REQUEST_WINDOW_MS;
    const windowCount = windowExpired ? 0 : (user.passwordResetOtpRequestCount || 0);
    const inCooldown = lastSent !== 0 && now - lastSent < RESEND_COOLDOWN_MS;

    if (!inCooldown && windowCount < MAX_REQUESTS_PER_HOUR) {
      const otp = String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');

      const prev = {
        lastSentAt: user.passwordResetOtpLastSentAt,
        windowStart: user.passwordResetOtpWindowStart,
        requestCount: user.passwordResetOtpRequestCount,
        resetToken: user.resetPasswordToken,
        resetExpire: user.resetPasswordExpire
      };

      // QUERY: main — store the hashed OTP, expiry, attempts and rate-limit counters.
      await User.updateOne({ _id: user._id }, {
        $set: {
          passwordResetOtpHash: hashOtp(otp),
          passwordResetOtpExpires: new Date(now + OTP_TTL_MS),
          passwordResetOtpAttempts: 0,
          passwordResetOtpLastSentAt: new Date(now),
          passwordResetOtpWindowStart: windowExpired ? new Date(now) : user.passwordResetOtpWindowStart,
          passwordResetOtpRequestCount: windowCount + 1
        },
        $unset: { resetPasswordToken: '', resetPasswordExpire: '' }
      });

      try {
        await sendOtpEmail(user.email, otp);
      } catch (err) {
        console.error(
          `[mailer] send failed for ${user.email} (code=${err?.code || 'n/a'}): ${redactMailerSecrets(err?.message)}`
        );

        const $unset = {
          passwordResetOtpHash: '',
          passwordResetOtpExpires: '',
          passwordResetOtpAttempts: ''
        };
        const $set = {};
        if (prev.lastSentAt) $set.passwordResetOtpLastSentAt = prev.lastSentAt;
        else $unset.passwordResetOtpLastSentAt = '';
        if (prev.windowStart) $set.passwordResetOtpWindowStart = prev.windowStart;
        else $unset.passwordResetOtpWindowStart = '';
        if (prev.requestCount != null) $set.passwordResetOtpRequestCount = prev.requestCount;
        else $unset.passwordResetOtpRequestCount = '';
        if (prev.resetToken) $set.resetPasswordToken = prev.resetToken;
        else $unset.resetPasswordToken = '';
        if (prev.resetExpire) $set.resetPasswordExpire = prev.resetExpire;
        else $unset.resetPasswordExpire = '';

        // QUERY: rollback — undo the OTP write when the send never happened.
        await User.updateOne({ _id: user._id }, { $set, $unset });
      }
    }
  }

  res.json({ success: true, message: GENERIC_MESSAGE });
});

// WHERE USED: POST /api/auth/verify-otp — second step of /forgot-password.
// HOW USED: constant-time compares the code, counts wrong attempts (locks after
// 5), and on success mints a single-use reset token whose hash is stored.
export const verifyOtp = catchAsync(async (req, res) => {
  const email = normalizeEmail(req.body.email);
  const otp = String(req.body.otp);

  // QUERY: main — load the account and its OTP state for verification.
  const user = await User.findOne({ email });

  const hasOtp =
    user &&
    user.passwordResetOtpHash &&
    user.passwordResetOtpExpires &&
    user.passwordResetOtpExpires.getTime() > Date.now();
  const locked = hasOtp && (user.passwordResetOtpAttempts || 0) >= MAX_VERIFY_ATTEMPTS;

  if (!hasOtp || locked) {
    throw new ApiError(400, VERIFY_FAILURE_MESSAGE);
  }

  if (!digestsMatch(hashOtp(otp), user.passwordResetOtpHash)) {
    const attempts = (user.passwordResetOtpAttempts || 0) + 1;

    // QUERY: record the failed attempt; expire the code at the 5th miss.
    await User.updateOne({ _id: user._id }, {
      $set: {
        passwordResetOtpAttempts: attempts,
        ...(attempts >= MAX_VERIFY_ATTEMPTS ? { passwordResetOtpExpires: new Date(0) } : {})
      }
    });

    throw new ApiError(400, VERIFY_FAILURE_MESSAGE);
  }

  const resetToken = crypto.randomBytes(32).toString('hex');

  // QUERY: store only the reset-token hash and consume the OTP (single use).
  await User.updateOne({ _id: user._id }, {
    $set: {
      resetPasswordToken: hashToken(resetToken),
      resetPasswordExpire: new Date(Date.now() + RESET_TOKEN_TTL_MS),
      passwordResetOtpAttempts: 0
    },
    $unset: { passwordResetOtpHash: '', passwordResetOtpExpires: '' }
  });

  res.json({ success: true, message: 'Verification code verified', resetToken });
});

// WHERE USED: POST /api/auth/reset-password — final step of /forgot-password.
// HOW USED: validates the single-use token + expiry, sets the new password
// (bcrypt pre-save hook hashes it), then clears every OTP/reset field.
export const resetPassword = catchAsync(async (req, res) => {
  const { email, resetToken, newPassword } = req.body;

  // QUERY: main — load the account holding the reset token.
  const user = await User.findOne({ email: normalizeEmail(email) });

  const validToken =
    user &&
    user.resetPasswordToken &&
    user.resetPasswordExpire &&
    user.resetPasswordExpire.getTime() > Date.now() &&
    digestsMatch(hashToken(resetToken), user.resetPasswordToken);

  if (!validToken) {
    throw new ApiError(400, 'Reset link is invalid or has expired. Please request a new code.');
  }

  user.password = newPassword;

  // QUERY: persist the new password (bcrypt pre-save hook hashes it, same path as register).
  await user.save();

  // QUERY: clear every OTP / reset field so nothing is reusable.
  await User.updateOne({ _id: user._id }, {
    $unset: {
      resetPasswordToken: '',
      resetPasswordExpire: '',
      passwordResetOtpHash: '',
      passwordResetOtpExpires: '',
      passwordResetOtpAttempts: '',
      passwordResetOtpLastSentAt: '',
      passwordResetOtpWindowStart: '',
      passwordResetOtpRequestCount: ''
    }
  });

  res.json({ success: true, message: 'Password updated successfully' });
});

export default { forgotPassword, verifyOtp, resetPassword };
