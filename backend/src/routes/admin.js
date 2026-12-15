import express from 'express';
import { body } from 'express-validator';
import { protect, adminOnly } from '../middleware/auth.js';
import User from '../models/User.js';
import Product from '../models/Product.js';
import Order from '../models/Order.js';
import Artisan from '../models/Artisan.js';
import ArtisanApplication from '../models/ArtisanApplication.js';
import Donation from '../models/Donation.js';
import catchAsync from '../utils/catchAsync.js';
import ApiError from '../utils/ApiError.js';
import { updatePaymentStatusForDelivery } from '../utils/orderPaymentStatus.js';
import validate from '../middleware/validate.js';
import { timeSeriesValidators } from '../validators/adminValidators.js';
import { getTimeSeries } from '../controllers/adminStatsController.js';

// UI USED IN:
// /admin/dashboard, /admin/users, /admin/orders, /admin/products and related
// admin management pages under /admin/*.
// HOW USED: every route = protect + adminOnly; catchAsync for errors; counts and
// aggregates feed dashboard totals, find/update/delete manage records.
// MAIN QUERY PURPOSE: dashboard stats, paginated user/order lists, status updates,
// stock restore on cancel, user deletion.
const router = express.Router();

// WHERE USED: GET /api/admin/stats — /admin/dashboard KPI cards and widgets.
// HOW USED: protect + adminOnly; parallel Promise.all counts then recent lists.
router.get('/stats', protect, adminOnly, catchAsync(async (req, res) => {
  const [users, products, orders, artisans, donations, paidOrders, pendingApplications] = await Promise.all([

    // QUERY: total registered users for /admin/dashboard.
    User.countDocuments(),

    // QUERY: total products.
    Product.countDocuments(),

    // QUERY: total orders.
    Order.countDocuments(),

    // QUERY: count profiles belonging to users shown in the public artisan directory.
    User.distinct('_id', { role: 'ARTISAN' })
      .then((artisanUserIds) => Artisan.countDocuments({ user: { $in: artisanUserIds } })),

    // QUERY: sum completed donation amounts.
    Donation.aggregate([{ $match: { paymentStatus: 'completed' } }, { $group: { _id: null, total: { $sum: '$amount' } } }]),

    // QUERY: sum paid-order totals as admin revenue.
    Order.aggregate([{ $match: { paymentStatus: 'paid' } }, { $group: { _id: null, total: { $sum: '$total' } } }]),

    // QUERY: count pending artisan applications.
    ArtisanApplication.countDocuments({ status: 'PENDING' })
  ]);

  // QUERY: main — latest 5 orders with customer names for the dashboard table.
  const recentOrders = await Order.find().sort('-createdAt').limit(5)
    .populate('user', 'name email');

  // QUERY: newest 5 products for the dashboard preview list.
  const topProducts = await Product.find().sort('-createdAt').limit(5);

  res.json({
    success: true,
    stats: {
      users,
      products,
      orders,
      artisans,
      revenue: paidOrders[0]?.total || 0,
      totalDonations: donations[0]?.total || 0,
      pendingApplications,
      recentOrders,
      topProducts
    }
  });
}));

// WHERE USED: GET /api/admin/stats/timeseries — /admin/dashboard charts.
// HOW USED: protect + adminOnly + timeSeriesValidators + validate; DB work in
// adminStatsController.getTimeSeries.
router.get('/stats/timeseries', protect, adminOnly, timeSeriesValidators, validate, getTimeSeries);

// WHERE USED: GET /api/admin/artisans — artisan owner selector in Admin/Products.
// HOW USED: protect + adminOnly; includes verified and newly approved artisan profiles.
router.get('/artisans', protect, adminOnly, catchAsync(async (req, res) => {
  const artisans = await Artisan.find()
    .select('businessName user isVerified')
    .populate('user', 'name email')
    .sort('businessName');

  res.json({ success: true, artisans });
}));

// WHERE USED: PATCH /api/admin/artisans/:id/verify — Verify/Unverify button on
// the APPROVED cards of /admin/applications.
// HOW USED: protect + adminOnly; flips Artisan.isVerified, which drives the
// artisan dashboard badge ("Verified artisan" vs "Verification pending").
router.patch('/artisans/:id/verify', protect, adminOnly, [
  body('isVerified')
    .isBoolean()
    .withMessage('isVerified must be a boolean')
    .toBoolean()
], validate, catchAsync(async (req, res) => {
  // QUERY: main — load the artisan profile whose badge state is being changed.
  const artisan = await Artisan.findById(req.params.id);
  if (!artisan) {
    throw new ApiError(404, 'Artisan profile not found');
  }

  artisan.isVerified = req.body.isVerified;

  // QUERY: main — persist the new verification flag.
  await artisan.save();

  res.json({
    success: true,
    message: artisan.isVerified ? 'Artisan verified' : 'Artisan verification removed',
    artisan: { _id: artisan._id, businessName: artisan.businessName, isVerified: artisan.isVerified }
  });
}));

// WHERE USED: GET /api/admin/users — /admin/users table (search, role filter, paging).
// HOW USED: protect + adminOnly; role/search from query string; password excluded.
router.get('/users', protect, adminOnly, catchAsync(async (req, res) => {
  const { page = 1, limit = 20, role, search } = req.query;
  const query = {};
  if (role) query.role = role;
  if (search) {
    const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    query.$or = [{ name: regex }, { email: regex }];
  }

  // QUERY: main — paginated user list for /admin/users, newest first.
  const users = await User.find(query).select('-password').sort('-createdAt')
    .skip((page - 1) * limit).limit(Number(limit));

  // QUERY: same-filter count for user-list pagination totals.
  res.json({ success: true, users, total: await User.countDocuments(query) });
}));

// WHERE USED: PUT /api/admin/users/:id — edit role/status on /admin/users.
// HOW USED: protect + adminOnly; only customer/artisan roles and active/blocked statuses are editable.
router.put('/users/:id', protect, adminOnly, [
  body('role')
    .optional()
    .isIn(['CUSTOMER', 'ARTISAN']).withMessage('Role must be CUSTOMER or ARTISAN'),
  body('status')
    .optional()
    .isIn(['ACTIVE', 'BLOCKED']).withMessage('Status must be ACTIVE or BLOCKED')
], validate, catchAsync(async (req, res) => {
  if (req.body.email !== undefined) {
    throw new ApiError(400, 'Email cannot be edited from admin user management');
  }

  const allowlist = ['name', 'role', 'status'];
  const updates = {};
  for (const field of allowlist) {
    if (req.body[field] !== undefined) updates[field] = req.body[field];
  }

  if (updates.role !== undefined) {
    const existing = await User.findById(req.params.id).select('role');
    if (!existing) throw new ApiError(404, 'User not found');
    if (existing.role === 'ADMIN') {
      throw new ApiError(403, 'Admin roles cannot be changed here');
    }
  }

  // QUERY: update allowed user fields, return the password-free record.
  const user = await User.findByIdAndUpdate(req.params.id, updates, { new: true, runValidators: true }).select('-password');
  if (!user) throw new ApiError(404, 'User not found');
  res.json({ success: true, user });
}));

// WHERE USED: GET /api/admin/orders — /admin/orders list (status filters, paging).
// HOW USED: protect + adminOnly; orderStatus/paymentStatus from query string.
router.get('/orders', protect, adminOnly, catchAsync(async (req, res) => {
  const { page = 1, limit = 20, orderStatus, paymentStatus } = req.query;

  // Repair COD orders delivered before delivery began updating payment status.
  await Order.updateMany(
    {
      orderStatus: 'delivered',
      paymentStatus: 'pending',
      $or: [
        { paymentMethod: 'cod' },
        { paymentMethod: null },
        { paymentMethod: { $exists: false } }
      ]
    },
    { $set: { paymentStatus: 'paid' } }
  );

  const query = {};
  if (orderStatus) query.orderStatus = orderStatus;
  if (paymentStatus) query.paymentStatus = paymentStatus;

  // QUERY: main — count filtered admin orders for pagination.
  const total = await Order.countDocuments(query);

  // QUERY: main — filtered order list with customer and product details.
  const orders = await Order.find(query)
    .populate('user', 'name email')
    .populate('items.product', 'name price images')
    .sort('-createdAt')
    .skip((page - 1) * limit)
    .limit(Number(limit));

  res.json({
    success: true,
    orders,
    page: Number(page),
    pages: Math.ceil(total / limit),
    total
  });
}));

// WHERE USED: PUT /api/admin/orders/:id/status — status dropdown on /admin/orders.
// HOW USED: protect + adminOnly; status allowlist; COD payment is marked paid
// on delivery; cancelling restores stock and blocks paid orders until refunded.
router.put('/orders/:id/status', protect, adminOnly, catchAsync(async (req, res) => {
  const { orderStatus, trackingNumber, trackingUrl } = req.body;
  const allowed = ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'];
  if (!allowed.includes(orderStatus)) {
    throw new ApiError(400, `Order status must be one of: ${allowed.join(', ')}`);
  }

  // QUERY: main — load the order whose status is being changed in /admin/orders.
  const order = await Order.findById(req.params.id);
  if (!order) throw new ApiError(404, 'Order not found');

  if (orderStatus === 'cancelled' && order.orderStatus !== 'cancelled') {
    if (order.paymentStatus === 'paid') {
      throw new ApiError(400, 'Paid orders cannot be cancelled without processing a refund first');
    }

    // QUERY: main — restore stock for every item of the newly cancelled order.
    await Promise.all(order.items.map((item) =>
      Product.updateOne({ _id: item.product }, { $inc: { stock: item.quantity } })
    ));
  }

  order.paymentStatus = updatePaymentStatusForDelivery(order, orderStatus);
  order.orderStatus = orderStatus;
  if (trackingNumber !== undefined) order.trackingNumber = String(trackingNumber).trim();
  if (trackingUrl !== undefined) order.trackingUrl = String(trackingUrl).trim();

  // QUERY: persist new status/tracking via document save (mongoose hooks run).
  await order.save();

  res.json({ success: true, order });
}));

// WHERE USED: DELETE /api/admin/users/:id — delete button on /admin/users.
// HOW USED: protect + adminOnly; 404 when the id does not exist.
router.delete('/users/:id', protect, adminOnly, catchAsync(async (req, res) => {

  // QUERY: main — permanently delete the selected user document.
  const user = await User.findByIdAndDelete(req.params.id);
  if (!user) throw new ApiError(404, 'User not found');
  res.json({ success: true, message: 'User deleted' });
}));

export default router;
