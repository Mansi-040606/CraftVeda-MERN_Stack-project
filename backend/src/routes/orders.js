import express from 'express';
import { body } from 'express-validator';
import Order from '../models/Order.js';
import Product from '../models/Product.js';
import { protect } from '../middleware/auth.js';
import validate from '../middleware/validate.js';
import catchAsync from '../utils/catchAsync.js';
import ApiError from '../utils/ApiError.js';

// UI USED IN: /checkout (POST create), /orders (GET list), /order/:id (GET detail),
// order cancel button (PUT cancel), /admin/orders (admin uses separate route).
// HOW USED: protect = only logged-in customer; validate = express-validator checks;
// catchAsync = forwards errors to global handler.
// MAIN QUERY PURPOSE: filter orders by logged-in user, paginate, create order,
// atomically reserve stock, restore stock on cancel.
const router = express.Router();

// HOW USED: allowed payment method values for POST /api/orders body validation.
const PAYMENT_METHODS = ['cod', 'razorpay', 'card', 'upi', 'netbanking', 'wallet'];
const PHONE_PATTERN = /^\d{10}$/;

// HOW USED: express-validator chain run by `validate` middleware before POST / handler.
// WHERE USED: /checkout submit form posts items + shippingAddress + paymentMethod.
const createOrderValidators = [
  body('items')
    .notEmpty().withMessage('Items are required').bail()
    .isArray({ min: 1 }).withMessage('Items must be a non-empty array'),
  body('items.*.product')
    .notEmpty().withMessage('Product is required').bail()
    .isMongoId().withMessage('Product must be a valid id'),
  body('items.*.quantity')
    .notEmpty().withMessage('Quantity is required').bail()
    .isInt({ min: 1 }).withMessage('Quantity must be an integer greater than or equal to 1'),
  body('shippingAddress')
    .notEmpty().withMessage('Shipping address is required').bail()
    .isObject().withMessage('Shipping address must be an object'),
  body('shippingAddress.street').notEmpty().withMessage('Street is required'),
  body('shippingAddress.city').notEmpty().withMessage('City is required'),
  body('shippingAddress.state').notEmpty().withMessage('State is required'),
  body('shippingAddress.pincode').notEmpty().withMessage('Pincode is required'),
  body('phone')
    .optional()
    .matches(PHONE_PATTERN).withMessage('Phone number must be 10 digits'),
  body('phone')
    .if((_, { req }) => req.body.paymentMethod !== 'cod')
    .notEmpty().withMessage('Phone number is required for online payment').bail()
    .matches(PHONE_PATTERN).withMessage('Phone number must be 10 digits'),
  body('paymentMethod')
    .notEmpty().withMessage('Payment method is required').bail()
    .isIn(PAYMENT_METHODS).withMessage(`Payment method must be one of: ${PAYMENT_METHODS.join(', ')}`)
];

// WHERE USED: GET /api/orders — /orders page (customer order history list).
// HOW USED: protect = auth, page/limit/status from query string, respond JSON.
router.get('/', protect, catchAsync(async (req, res) => {
  const { page = 1, limit = 10, status } = req.query;

  // QUERY: base filter — only the logged-in customer's orders (main space for this route).
  const query = { user: req.user._id };

  // QUERY: optional status filter when /orders passes ?status= (e.g. delivered).
  if (status) query.orderStatus = status;

  // QUERY: count matching orders for pagination totals on /orders.
  const total = await Order.countDocuments(query);

  // QUERY: paged order list, product fields populated, newest first for /orders UI.
  const orders = await Order.find(query)
    .populate('items.product', 'name images price')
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

// WHERE USED: GET /api/orders/:id — /order/:id order detail page.
// HOW USED: protect = only owner can view; 404 if not found.
router.get('/:id', protect, catchAsync(async (req, res) => {
  // QUERY: main — find order by id AND owner (prevents viewing others' orders).
  const order = await Order.findOne({ _id: req.params.id, user: req.user._id })
    .populate('items.product', 'name images price category')
    .populate('certificate');

  if (!order) throw new ApiError(404, 'Order not found');

  res.json({ success: true, order });
}));

// WHERE USED: POST /api/orders — /checkout place-order submit.
// HOW USED: protect + createOrderValidators + validate, then create order.
router.post('/', protect, createOrderValidators, validate, catchAsync(async (req, res) => {
  const { items, shippingAddress, paymentMethod, notes, phone } = req.body;
  if (phone && !req.user.phone) {
    req.user.phone = phone;
    await req.user.save();
  }

  const productIds = [...new Set(items.map((i) => i.product))];

  // QUERY: main — load all checkout products in one shot to verify stock & server prices.
  const products = await Product.find({ _id: { $in: productIds } });
  const productMap = new Map(products.map((p) => [p._id.toString(), p]));

  // HOW USED: build order items from server-side price (never trust client price).
  const orderItems = [];
  for (const item of items) {
    const product = productMap.get(String(item.product));
    if (!product) throw new ApiError(404, 'Product not found');
    if (!product.isActive) throw new ApiError(400, 'Product is unavailable');
    if (product.stock < item.quantity) {
      throw new ApiError(400, `Insufficient stock for ${product.name}`);
    }

    orderItems.push({
      product: product._id,
      quantity: item.quantity,
      price: product.price,
      customization: item.customization
    });
  }

  const reserved = [];
  try {
    for (const item of orderItems) {
      // QUERY: main — atomic stock decrement only when stock >= qty (race-safe checkout).
      const updated = await Product.updateOne(
        { _id: item.product, stock: { $gte: item.quantity } },
        { $inc: { stock: -item.quantity } }
      );
      if (updated.modifiedCount === 0) {
        const product = productMap.get(item.product.toString());
        throw new ApiError(400, `Insufficient stock for ${product ? product.name : 'product'}`);
      }
      reserved.push(item);
    }
  } catch (error) {
    // QUERY: rollback — restore stock already reserved by this failed checkout.
    await Promise.all(reserved.map((item) =>
      Product.updateOne({ _id: item.product }, { $inc: { stock: item.quantity } })
    ));
    throw error;
  }

  // HOW USED: pricing — subtotal, free shipping over ₹500 else ₹50, 18% GST rounded.
  const subtotal = orderItems.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  const shippingCost = subtotal > 500 ? 0 : 50;
  const tax = Math.round(subtotal * 0.18);
  const total = subtotal + shippingCost + tax;

  // QUERY: main — insert final Order document shown on /order/:id and /orders.
  const order = await Order.create({
    user: req.user._id,
    items: orderItems,
    shippingAddress,
    paymentMethod,
    subtotal,
    shippingCost,
    tax,
    total,
    notes
  });

  res.status(201).json({ success: true, order });
}));

// WHERE USED: PUT /api/orders/:id/cancel — cancel button on /order/:id (pre-ship only).
// HOW USED: protect = only owner; blocks shipped/delivered/cancelled and paid orders.
router.put('/:id/cancel', protect, catchAsync(async (req, res) => {
  // QUERY: main — fetch order owned by logged-in customer for cancel checks.
  const order = await Order.findOne({ _id: req.params.id, user: req.user._id });

  if (!order) throw new ApiError(404, 'Order not found');
  if (['shipped', 'delivered', 'cancelled'].includes(order.orderStatus)) {
    throw new ApiError(400, 'Cannot cancel this order');
  }
  if (order.paymentStatus === 'paid') {
    throw new ApiError(400, 'Paid orders cannot be cancelled online. Contact support to request a refund.');
  }

  // HOW USED: mark cancelled then persist via mongoose document save (hooks run).
  order.orderStatus = 'cancelled';
  await order.save();

  // QUERY: main — restore each item's stock after cancellation.
  await Promise.all(order.items.map((item) =>
    Product.updateOne({ _id: item.product }, { $inc: { stock: item.quantity } })
  ));

  res.json({ success: true, order });
}));

export default router;
