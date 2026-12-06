import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

// WHERE USED: middleware/auth.js (JWT → req.user), routes/auth.js (register/
// login/OTP/Google/avatar), routes/admin.js (user list/block/delete), routes/artisanApplications.js,
// routes/artisans.js (profile), controllers/wishlistController.js, controllers/cartController.js,
// controllers/passwordResetController.js, controllers/adminStatsController.js, scripts/seedAdmin.js.
// HOW USED: account schema — roles (CUSTOMER/ARTISAN/ADMIN), status, address,
// embedded wishlist/cart arrays, Google sub, and hashed password-reset OTP state.

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true },
  password: { type: String, required: true, minlength: 6 },
  phone: { type: String },
  role: { type: String, enum: ['CUSTOMER', 'ARTISAN', 'ADMIN'], default: 'CUSTOMER' },
  status: { type: String, enum: ['ACTIVE', 'PENDING', 'BLOCKED'], default: 'ACTIVE' },
  avatar: { type: String },
  address: {
    street: String,
    city: String,
    state: String,
    pincode: String,
    country: { type: String, default: 'India' }
  },
  // HOW USED: wishlist lives here as a Product id array (there is no separate
  // Wishlist model) — wishlistController reads/writes this field.
  wishlist: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Product' }],
  cart: [{
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
    quantity: { type: Number, default: 1 }
  }],
  // HOW USED: sparse unique index on googleId — users without Google sign-in
  // are not indexed, so existing documents keep working untouched.
  googleId: { type: String, unique: true, sparse: true },
  // HOW USED: password reset — single-use hashed token plus OTP state; the OTP
  // itself is never stored, only an HMAC-SHA256 keyed with JWT_SECRET.
  resetPasswordToken: String,
  resetPasswordExpire: Date,
  passwordResetOtpHash: String,
  passwordResetOtpExpires: Date,
  passwordResetOtpAttempts: { type: Number, default: 0 },
  passwordResetOtpLastSentAt: Date,
  passwordResetOtpWindowStart: Date,
  passwordResetOtpRequestCount: { type: Number, default: 0 },
  createdAt: { type: Date, default: Date.now }
}, { timestamps: true });

// HOW USED: pre-save hook — bcrypt-hashes the password (cost 12) only when the
// password field changed (register, reset, admin edit).
userSchema.pre('save', async function(next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 12);
  next();
});

// HOW USED: instance method — timing-safe compare for login/OTP verification.
userSchema.methods.comparePassword = async function(candidatePassword) {
  return await bcrypt.compare(candidatePassword, this.password);
};

const User = mongoose.model('User', userSchema);
export default User;
