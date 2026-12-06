import express from 'express';
import { body } from 'express-validator';
import crypto from 'crypto';
import User from '../models/User.js';
import { protect } from '../middleware/auth.js';
import validate from '../middleware/validate.js';
import catchAsync from '../utils/catchAsync.js';
import ApiError from '../utils/ApiError.js';
import jwt from 'jsonwebtoken';
import { verifyGoogleCredential } from '../utils/googleAuth.js';
import {
  forgotPassword,
  verifyOtp,
  resetPassword
} from '../controllers/passwordResetController.js';
import {
  forgotPasswordValidators,
  verifyOtpValidators,
  resetPasswordValidators
} from '../validators/passwordResetValidators.js';
import {
  requireCloudinary,
  handleUpload,
  validateImageFiles,
  uploadImageBuffers,
  destroyImageByUrl,
  PROFILE_FOLDER
} from '../utils/images.js';

// UI USED IN:
// /auth (login/register/Google sign-in), /forgot-password (OTP reset),
// /profile (edit profile, change password, avatar upload), header session via /me.
// HOW USED: protect = logged-in only; express-validator + validate = body checks;
// catchAsync = forwards errors to global handler.
// MAIN QUERY PURPOSE: create/find/update User docs and verify password/Google identity.
const router = express.Router();

// HOW USED: signs a 30-day JWT carrying the user id for register/login/Google responses.
const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: '30d' });
};

// WHERE USED: POST /api/auth/register — /auth page register tab submit.
// HOW USED: express-validator chain (name/email/password) + validate, then create customer.
router.post('/register', [
  body('name').trim().notEmpty().withMessage('Name is required'),
  body('email').isEmail().withMessage('Valid email is required'),
  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters')
], validate, catchAsync(async (req, res) => {
  const { name, email, password } = req.body;

  // QUERY: main — reject duplicate email before inserting the new account.
  const exists = await User.findOne({ email });
  if (exists) throw new ApiError(400, 'Email already registered');

  // QUERY: main — insert new CUSTOMER account with ACTIVE status.
  const user = await User.create({ 
    name, 
    email, 
    password, 
    role: 'CUSTOMER',
    status: 'ACTIVE'
  });

  res.status(201).json({
    success: true,
    token: generateToken(user._id),
    user: {
      id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      status: user.status
    }
  });
}));

// WHERE USED: POST /api/auth/login — /auth page login tab submit.
// HOW USED: email/password validators + validate, bcrypt compare, blocked check.
router.post('/login', [
  body('email').isEmail().withMessage('Valid email is required'),
  body('password').notEmpty().withMessage('Password is required')
], validate, catchAsync(async (req, res) => {
  const { email, password } = req.body;

  // QUERY: main — load user by email then verify hashed password.
  const user = await User.findOne({ email });
  if (!user || !(await user.comparePassword(password))) {
    throw new ApiError(401, 'Invalid email or password');
  }

  if (user.status === 'BLOCKED') {
    throw new ApiError(403, 'Account is blocked');
  }

  res.json({
    success: true,
    token: generateToken(user._id),
    user: {
      id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      status: user.status
    }
  });
}));

// WHERE USED: GET /api/auth/me — header/profile session hydration on every authed page load.
// HOW USED: protect = JWT required, password field stripped from response.
router.get('/me', protect, catchAsync(async (req, res) => {

  // QUERY: main — fetch current user without password for session UI.
  const user = await User.findById(req.user._id).select('-password');
  res.json({ success: true, user });
}));

// WHERE USED: POST /api/auth/google — Google sign-in button on /auth.
// HOW USED: validate checks credential string, verifyGoogleCredential decodes ID token,
// then issues our JWT in the same shape as /login. Never creates ADMIN/ARTISAN
// and never changes an existing user's role.
router.post('/google', [
  body('credential').trim().notEmpty().withMessage('Google credential is required')
], validate, catchAsync(async (req, res) => {
  if (!process.env.GOOGLE_CLIENT_ID?.trim()) {
    throw new ApiError(503, 'Google sign-in is not configured');
  }

  const payload = await verifyGoogleCredential(req.body.credential);

  if (!payload?.email || payload.email_verified !== true) {
    throw new ApiError(401, 'Google account email is not verified');
  }

  const email = String(payload.email).toLowerCase().trim();

  // QUERY: main — find existing account by verified Google email.
  let user = await User.findOne({ email });

  if (user) {
    if (user.status === 'BLOCKED') {
      throw new ApiError(403, 'Account is blocked');
    }
    // HOW USED: remember Google id for future logins; role/status are never touched.
    if (!user.googleId && payload.sub) {
      user.googleId = payload.sub;

      // QUERY: persist linked googleId on first Google login for this account.
      await user.save();
    }
  } else {
    // HOW USED: password field is schema-required; random value makes it unusable —
    // owner signs in with Google or sets a real one via forgot-password.
    // Role is always CUSTOMER (never ADMIN/ARTISAN here).

    // QUERY: main — create brand-new CUSTOMER seeded from Google profile.
    user = await User.create({
      name: payload.name?.trim() || email.split('@')[0],
      email,
      password: crypto.randomBytes(48).toString('base64url'),
      role: 'CUSTOMER',
      status: 'ACTIVE',
      avatar: payload.picture,
      googleId: payload.sub
    });
  }

  res.json({
    success: true,
    token: generateToken(user._id),
    user: {
      id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      status: user.status
    }
  });
}));

// WHERE USED: POST /api/auth/forgot-password — /forgot-password step 1 (send OTP email).
// HOW USED: strict OTP rate limiter in app.js + forgotPasswordValidators + validate;
// DB work lives in passwordResetController.
router.post('/forgot-password', forgotPasswordValidators, validate, forgotPassword);

// WHERE USED: POST /api/auth/verify-otp — /forgot-password step 2 (check the code).
// HOW USED: strict OTP rate limiter in app.js + verifyOtpValidators + validate.
router.post('/verify-otp', verifyOtpValidators, validate, verifyOtp);

// WHERE USED: POST /api/auth/reset-password — /forgot-password step 3 (set new password).
// HOW USED: strict OTP rate limiter in app.js + resetPasswordValidators + validate.
router.post('/reset-password', resetPasswordValidators, validate, resetPassword);

// WHERE USED: PUT /api/auth/profile — /profile page save button.
// HOW USED: protect + optional field validators + validate, partial update via findByIdAndUpdate.
router.put('/profile', protect, [
  body('name').optional().isString().trim().notEmpty().withMessage('Name cannot be empty'),
  body('phone').optional().isString().trim(),
  body('address').optional().isObject().withMessage('Address must be an object'),
  body('avatar').optional().isString().trim()
], validate, catchAsync(async (req, res) => {
  const { name, phone, address, avatar } = req.body;
  const updates = {};
  if (name !== undefined) updates.name = name;
  if (phone !== undefined) updates.phone = phone;
  if (avatar !== undefined) updates.avatar = avatar;
  if (address !== undefined) {
    updates.address = {
      street: address.street?.trim() || '',
      city: address.city?.trim() || '',
      state: address.state?.trim() || '',
      pincode: address.pincode?.trim() || '',
      country: address.country?.trim() || 'India'
    };
  }

  // QUERY: main — apply allowed profile fields and return password-free user.
  const user = await User.findByIdAndUpdate(
    req.user._id,
    updates,
    { new: true, runValidators: true }
  ).select('-password');

  res.json({ success: true, user });
}));

// WHERE USED: PUT /api/auth/password — /profile change-password form.
// HOW USED: protect + current/new password validators, bcrypt re-verify before update.
router.put('/password', protect, [
  body('currentPassword').notEmpty().withMessage('Current password is required'),
  body('newPassword').isLength({ min: 6 }).withMessage('New password must be at least 6 characters')
], validate, catchAsync(async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  // QUERY: main — load current user to verify the existing password.
  const user = await User.findById(req.user._id);
  if (!(await user.comparePassword(currentPassword))) {
    throw new ApiError(400, 'Current password is incorrect');
  }

  user.password = newPassword;

  // QUERY: persist new password through mongoose save (hash hook runs).
  await user.save();

  res.json({ success: true, message: 'Password updated successfully' });
}));

// WHERE USED: POST /api/auth/avatar — /profile avatar upload button.
// HOW USED: protect + requireCloudinary + handleUpload middleware (1 file),
// then validate/upload via Cloudinary helpers; old remote copy destroyed best-effort.
router.post('/avatar', protect, requireCloudinary, handleUpload('avatar', 1),
  catchAsync(async (req, res) => {
    const files = validateImageFiles(req.files);
    if (files.length !== 1) throw new ApiError(400, 'Upload exactly one image');

    // QUERY: main — load logged-in user before replacing avatar URL.
    const user = await User.findById(req.user._id);
    if (!user) throw new ApiError(401, 'User not found');

    // QUERY: upload image buffers to Cloudinary profile folder.
    const [uploaded] = await uploadImageBuffers(files, { folder: PROFILE_FOLDER });
    const previous = user.avatar;
    user.avatar = uploaded.secure_url;

    // QUERY: save new avatar URL on the user document.
    await user.save();

    if (previous && previous !== uploaded.secure_url) {
      await destroyImageByUrl(previous);
    }

    res.json({ success: true, user: { id: user._id, name: user.name, email: user.email, role: user.role, avatar: user.avatar } });
  }));

export default router;
