import express from 'express';
import { body } from 'express-validator';
import Certificate from '../models/Certificate.js';
import Order from '../models/Order.js';
import Product from '../models/Product.js';
import QRCode from 'qrcode';
import { protect } from '../middleware/auth.js';
import validate from '../middleware/validate.js';
import catchAsync from '../utils/catchAsync.js';
import ApiError from '../utils/ApiError.js';

// UI USED IN:
// /order/:id (generate + list), /verify and /verify/:certificateNumber (public
// authenticity check), certificate list sections for the buyer.
// HOW USED: protect for buyer routes, public for verify/detail; express-validator
// + validate on generate body; QRCode generates the embedded QR image.
// MAIN QUERY PURPOSE: ownership checks on Order, one-cert-per-order+product
// guard, Certificate find/create with populated product/artisan/buyer.
const router = express.Router();

// HOW USED: express-validator chain for POST /generate body validation.
// WHERE USED: "Generate certificate" button on /order/:id.
const generateValidators = [
  body('orderId')
    .notEmpty().withMessage('Order id is required').bail()
    .isMongoId().withMessage('Order must be a valid id'),
  body('productId')
    .optional()
    .isMongoId().withMessage('Product must be a valid id')
];

// WHERE USED: GET /api/certificates/mine — buyer's certificate list
// (profile/customer dashboard sections).
// HOW USED: protect = only the logged-in buyer's certificates.
router.get('/mine', protect, catchAsync(async (req, res) => {

  // QUERY: main — certificates owned by the logged-in buyer with product/artisan populated.
  const certificates = await Certificate.find({ buyer: req.user._id })
    .populate('product', 'name images category craftType')
    .populate('artisan', 'businessName')
    .sort('-createdAt');

  res.json({ success: true, certificates });
}));

// WHERE USED: GET /api/certificates/order/:orderId — certificates for one order
// on /order/:id.
// HOW USED: protect; order owner (or admin) only; 403 for others.
router.get('/order/:orderId', protect, catchAsync(async (req, res) => {

  // QUERY: main — load the order's owner for the authorization check.
  const order = await Order.findById(req.params.orderId).select('user');
  if (!order) throw new ApiError(404, 'Order not found');
  if (!order.user.equals(req.user._id) && req.user.role !== 'ADMIN') {
    throw new ApiError(403, 'Not authorized');
  }

  // QUERY: main — all certificates issued for this order.
  const certificates = await Certificate.find({ order: order._id })
    .populate('product', 'name images category craftType')
    .populate('artisan', 'businessName');

  res.json({ success: true, certificates });
}));

// WHERE USED: GET /api/certificates/verify/:certificateNumber — /verify page
// (QR/number authenticity check).
// HOW USED: public, no auth; returns valid:false instead of 404 for unknown numbers.
router.get('/verify/:certificateNumber', catchAsync(async (req, res) => {

  // QUERY: main — look up certificate by its public certificateNumber.
  const certificate = await Certificate.findOne({ 
    certificateNumber: req.params.certificateNumber 
  });

  if (!certificate) {
    return res.json({ success: false, valid: false, message: 'Certificate not found' });
  }

  res.json({
    success: true,
    valid: certificate.isValid,
    message: certificate.isValid ? 'Certificate is valid' : 'Certificate has been revoked'
  });
}));

// WHERE USED: GET /api/certificates/:certificateNumber — certificate detail
// (linked from /verify success and /order/:id).
// HOW USED: public; full product/artisan/buyer populated; 404 when missing.
router.get('/:certificateNumber', catchAsync(async (req, res) => {

  // QUERY: main — fetch certificate with product, artisan and buyer details.
  const certificate = await Certificate.findOne({ 
    certificateNumber: req.params.certificateNumber 
  })
    .populate('product', 'name images category craftType')
    .populate('artisan', 'businessName story profileImage')
    .populate('buyer', 'name');

  if (!certificate) throw new ApiError(404, 'Certificate not found');

  res.json({ success: true, certificate });
}));

// WHERE USED: POST /api/certificates/generate — "Generate certificate" on
// /order/:id for a delivered order.
// HOW USED: protect + generateValidators + validate; order must belong to the
// caller and be delivered; QRCode embeds a verifiable payload.
router.post('/generate', protect, generateValidators, validate, catchAsync(async (req, res) => {
  const { orderId, productId } = req.body;

  // HOW USED: order must belong to the logged-in user and must be delivered.
  // QUERY: main — load the order for ownership and status checks.
  const order = await Order.findById(orderId);
  if (!order) throw new ApiError(404, 'Order not found');
  if (!order.user.equals(req.user._id)) {
    throw new ApiError(403, 'You can only generate certificates for your own orders');
  }
  if (order.orderStatus !== 'delivered') {
    throw new ApiError(400, 'Certificate can only be generated after the order is delivered');
  }

  // HOW USED: the product must be one of the items in this order.
  const orderedProductIds = order.items.map((item) => item.product.toString());
  if (productId && !orderedProductIds.includes(productId)) {
    throw new ApiError(400, 'Product is not part of this order');
  }
  const targetProductId = productId || orderedProductIds[0];

  // QUERY: main — load the product with artisan origin for craft details.
  const product = await Product.findById(targetProductId)
    .select('artisan name craftType material')
    .populate('artisan', 'location businessName');
  if (!product) throw new ApiError(404, 'Product not found');

  const artisanId = product.artisan?._id || product.artisan;

  // HOW USED: one certificate per order + product.
  // QUERY: main — reject duplicate generation for this order+product pair.
  const existing = await Certificate.findOne({ order: order._id, product: product._id });
  if (existing) throw new ApiError(400, 'A certificate already exists for this order and product');

  const certificateNumber = `CV-${Date.now()}-${Math.random().toString(36).substr(2, 9).toUpperCase()}`;

  const qrData = JSON.stringify({
    cert: certificateNumber,
    product: product._id.toString(),
    artisan: artisanId.toString(),
    timestamp: Date.now()
  });

  // HOW USED: QRCode.toDataURL is a local image encode, not a DB query.
  const qrCode = await QRCode.toDataURL(qrData);

  const origin = [product.artisan?.location?.city, product.artisan?.location?.state]
    .filter(Boolean)
    .join(', ');

  // QUERY: main — insert the certificate document served by /verify/:number.
  const certificate = await Certificate.create({
    order: order._id,
    product: product._id,
    artisan: artisanId,
    buyer: req.user._id,
    certificateNumber,
    qrCode,
    craftDetails: {
      craftType: product.craftType || undefined,
      material: product.material || undefined,
      origin: origin || undefined
    }
  });

  res.status(201).json({ success: true, certificate });
}));

export default router;
