import express from 'express';
import { body } from 'express-validator';
import Donation from '../models/Donation.js';
import { protect, adminOnly } from '../middleware/auth.js';
import validate from '../middleware/validate.js';
import catchAsync from '../utils/catchAsync.js';
import ApiError from '../utils/ApiError.js';

// UI USED IN:
// /donate (public create + pay flow) and /admin/donations (admin list, status fix).
// HOW USED: protect for authenticated routes, adminOnly for /all and status patch;
// express-validator + validate on create/patch bodies; aggregates compute totals.
// MAIN QUERY PURPOSE: paginated donation lists, pending donation creation,
// paymentStatus updates.
const router = express.Router();
const DONATION_STATUSES = ['pending', 'completed', 'failed', 'refunded'];

// WHERE USED: GET /api/donations/all — /admin/donations table (status filter, paging).
// HOW USED: protect + adminOnly; per-status totals aggregated alongside the list.
router.get('/all', protect, adminOnly, catchAsync(async (req, res) => {
  const { page = 1, limit = 20, paymentStatus } = req.query;
  const query = {};
  if (paymentStatus) query.paymentStatus = paymentStatus;

  // QUERY: main — count donations matching the filter for admin pagination.
  const total = await Donation.countDocuments(query);

  // QUERY: main — paged donation list with donor name/email for /admin/donations.
  const donations = await Donation.find(query)
    .populate('donor', 'name email')
    .sort('-createdAt')
    .skip((page - 1) * limit)
    .limit(Number(limit));

  // QUERY: sum amounts grouped by paymentStatus for the admin totals bar.
  const totals = await Donation.aggregate([
    { $match: query },
    { $group: { _id: '$paymentStatus', total: { $sum: '$amount' }, count: { $sum: 1 } } }
  ]);

  res.json({
    success: true,
    donations,
    totals,
    page: Number(page),
    pages: Math.ceil(total / limit),
    total
  });
}));

// WHERE USED: GET /api/donations/mine — donation history (e.g. profile/customer areas).
// HOW USED: protect (any logged-in user); last 50 of the caller's donations;
// completed total summed in JS from the fetched page.
router.get('/mine', protect, catchAsync(async (req, res) => {

  // QUERY: main — recent donations made by the logged-in user.
  const donations = await Donation.find({ donor: req.user._id })
    .sort('-createdAt')
    .limit(50);

  const completedTotal = donations
    .filter((d) => d.paymentStatus === 'completed')
    .reduce((sum, d) => sum + (d.amount || 0), 0);

  res.json({
    success: true,
    donations,
    total: donations.length,
    completedTotal
  });
}));

// WHERE USED: GET /api/donations — public donation wall on /donate (completed only).
// HOW USED: public, no auth; optional craftType filter; grand total aggregated.
router.get('/', catchAsync(async (req, res) => {
  const { page = 1, limit = 12, craftType } = req.query;

  const query = { paymentStatus: 'completed' };
  if (craftType) query.craftType = craftType;

  // QUERY: main — count completed donations for the public wall's pagination.
  const total = await Donation.countDocuments(query);

  // QUERY: main — paged completed donations with donor names for /donate display.
  const donations = await Donation.find(query)
    .populate('donor', 'name')
    .sort('-createdAt')
    .skip((page - 1) * limit)
    .limit(Number(limit));

  // QUERY: sum of all completed donation amounts for the campaign total badge.
  const totalAmount = await Donation.aggregate([
    { $match: { paymentStatus: 'completed' } },
    { $group: { _id: null, total: { $sum: '$amount' } } }
  ]);

  res.json({
    success: true,
    donations,
    totalAmount: totalAmount[0]?.total || 0,
    page: Number(page),
    pages: Math.ceil(total / limit),
    total
  });
}));

// WHERE USED: POST /api/donations — /donate form submit (creates pending record
// before the /api/payments flow marks it completed).
// HOW USED: protect (must be logged in) + amount/craftType/message validators + validate.
router.post('/', protect, [
  body('amount').isFloat({ min: 1 }).withMessage('Donation amount must be at least ₹1'),
  body('craftType').optional().isString().trim(),
  body('message').optional().isString().trim().isLength({ max: 500 }).withMessage('Message must be 500 characters or fewer'),
  body('isAnonymous').optional().isBoolean()
], validate, catchAsync(async (req, res) => {
  const { amount, craftType, campaign, message, isAnonymous } = req.body;

  // QUERY: main — insert a pending donation owned by the logged-in donor.
  const donation = await Donation.create({
    donor: req.user._id,
    amount: Number(amount),
    craftType,
    campaign,
    message,
    isAnonymous: Boolean(isAnonymous),
    paymentStatus: 'pending'
  });

  res.status(201).json({ success: true, donation });
}));

// WHERE USED: PATCH /api/donations/:id — paymentStatus dropdown on /admin/donations.
// HOW USED: protect + adminOnly + status validator + validate; 404 when missing.
router.patch('/:id', protect, adminOnly, [
  body('paymentStatus')
    .isIn(DONATION_STATUSES)
    .withMessage(`paymentStatus must be one of: ${DONATION_STATUSES.join(', ')}`)
], validate, catchAsync(async (req, res) => {

  // QUERY: main — set new paymentStatus and return the updated donation with donor.
  const donation = await Donation.findByIdAndUpdate(
    req.params.id,
    { paymentStatus: req.body.paymentStatus },
    { new: true, runValidators: true }
  ).populate('donor', 'name email');

  if (!donation) throw new ApiError(404, 'Donation not found');
  res.json({ success: true, donation });
}));

export default router;
