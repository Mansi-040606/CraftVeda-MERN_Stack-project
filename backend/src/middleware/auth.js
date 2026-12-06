import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import ApiError from '../utils/ApiError.js';
import catchAsync from '../utils/catchAsync.js';

// WHERE USED: routes/artisanApplications.js, admin.js, auth.js, artisans.js,
// certificates.js, cart.js, craftStories.js, orders.js, payments.js,
// donations.js, products.js, reviews.js, giTags.js, workshops.js, wishlist.js.
// HOW USED: protect = verify Bearer JWT and attach req.user (without password);
// adminOnly = require role ADMIN; artisanOnly = allow ARTISAN or ADMIN;
// allowRoles(...roles) = factory restricting access to the listed roles.

// WHERE USED: every authenticated route listed above (via `protect`).
// HOW USED: extract JWT from Authorization header, verify, load user, call next().
export const protect = catchAsync(async (req, res, next) => {
  let token;

  if (req.headers.authorization?.startsWith('Bearer')) {
    token = req.headers.authorization.split(' ')[1];
  }

  if (!token) {
    throw new ApiError(401, 'Not authorized, no token provided');
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // QUERY: main — load user by JWT id, excluding password hash from req.user.
    req.user = await User.findById(decoded.id).select('-password');

    if (!req.user) {
      throw new ApiError(401, 'User not found');
    }

    next();
  } catch {
    throw new ApiError(401, 'Not authorized, token invalid');
  }
});

// WHERE USED: admin routes in admin.js, artisanApplications.js, craftStories.js,
// donations.js, giTags.js, products.js, reviews.js, workshops.js.
// HOW USED: after protect — 403 unless req.user.role === 'ADMIN'.
export const adminOnly = catchAsync(async (req, res, next) => {
  if (req.user?.role !== 'ADMIN') {
    throw new ApiError(403, 'Admin access required');
  }
  next();
});

// WHERE USED: artisan-scoped routes in artisans.js, products.js, workshops.js.
// HOW USED: after protect — allows ARTISAN and ADMIN roles, 403 otherwise.
export const artisanOnly = catchAsync(async (req, res, next) => {
  if (req.user?.role !== 'ARTISAN' && req.user?.role !== 'ADMIN') {
    throw new ApiError(403, 'Artisan access required');
  }
  next();
});

// WHERE USED: artisanApplications.js (CUSTOMER), artisans.js (ARTISAN/ADMIN),
// cart.js and wishlist.js (CUSTOMER/ARTISAN via router.use).
// HOW USED: role-check factory — 401 without user, 403 if role not allowed.
export const allowRoles = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      throw new ApiError(401, 'Not authorized');
    }
    if (!allowedRoles.includes(req.user.role)) {
      throw new ApiError(403, `Access denied. Allowed roles: ${allowedRoles.join(', ')}`);
    }
    next();
  };
};
