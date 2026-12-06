import { body } from 'express-validator';

// WHERE USED: POST /api/auth/forgot-password — { email } (auth.js forgotPassword).
// HOW USED: body chain trims and requires a valid email; the endpoint answers
// with the same generic message for every address so validation never reveals
// whether the account exists. No normalizeEmail(): it would strip dots from
// Gmail addresses and break the lookup for "first.last@gmail.com".
export const forgotPasswordValidators = [
  body('email')
    .trim()
    .notEmpty().withMessage('Email is required').bail()
    .isEmail().withMessage('Valid email is required')
];

// WHERE USED: POST /api/auth/verify-otp — { email, otp } (auth.js verifyOtp).
// HOW USED: body chain — valid email plus a 6-digit numeric OTP.
export const verifyOtpValidators = [
  body('email')
    .trim()
    .notEmpty().withMessage('Email is required').bail()
    .isEmail().withMessage('Valid email is required'),
  body('otp')
    .trim()
    .notEmpty().withMessage('Verification code is required').bail()
    .isLength({ min: 6, max: 6 }).withMessage('Verification code must be 6 digits').bail()
    .isNumeric().withMessage('Verification code must be 6 digits')
];

// WHERE USED: POST /api/auth/reset-password — { email, resetToken, newPassword }
// (auth.js resetPassword).
// HOW USED: body chain — valid email, 32–128 char reset token, newPassword of
// at least 6 chars so both flows accept the same password set.
export const resetPasswordValidators = [
  body('email')
    .trim()
    .notEmpty().withMessage('Email is required').bail()
    .isEmail().withMessage('Valid email is required'),
  body('resetToken')
    .trim()
    .notEmpty().withMessage('Reset token is required').bail()
    .isLength({ min: 32, max: 128 }).withMessage('Reset token is invalid'),
  body('newPassword')
    .notEmpty().withMessage('Password is required').bail()
    .isLength({ min: 6 }).withMessage('Password must be at least 6 characters')
];
