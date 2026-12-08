import mongoose from 'mongoose';

// WHERE USED: routes/orders.js (create/list/detail/cancel), routes/admin.js
// (admin order list + status updates), routes/payments.js (Cashfree verification/webhook
// status updates), routes/certificates.js (issue cert against an order),
// controllers/reviewController.js (verify purchased), controllers/artisanController.js
// (artisan order stats/list), controllers/adminStatsController.js (revenue stats).
// HOW USED: order schema — embeds items + shippingAddress for order history,
// stores pricing breakdown, payment/order status enums and tracking fields.

const orderItemSchema = new mongoose.Schema({
  product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
  quantity: { type: Number, required: true, min: 1 },
  price: { type: Number, required: true },
  customization: {
    option: String,
    value: String
  }
});

const orderSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  items: [orderItemSchema],
  shippingAddress: {
    street: { type: String, required: true },
    city: { type: String, required: true },
    state: { type: String, required: true },
    pincode: { type: String, required: true },
    country: { type: String, default: 'India' }
  },
  subtotal: { type: Number, required: true },
  shippingCost: { type: Number, default: 0 },
  tax: { type: Number, default: 0 },
  total: { type: Number, required: true },
  paymentMethod: { 
    type: String, 
    enum: ['cod', 'razorpay', 'card', 'upi', 'netbanking', 'wallet'],
    default: 'cod'
  },
  paymentStatus: { 
    type: String, 
    enum: ['pending', 'paid', 'failed', 'refunded'],
    default: 'pending'
  },
  paymentId: String,
  cashfreeOrderId: String,
  cashfreePaymentId: String,
  cashfreeAttemptCount: { type: Number, default: 0 },
  orderStatus: { 
    type: String, 
    enum: ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'],
    default: 'pending'
  },
  trackingNumber: String,
  trackingUrl: String,
  certificate: { type: mongoose.Schema.Types.ObjectId, ref: 'Certificate' },
  notes: String,
  createdAt: { type: Date, default: Date.now }
}, { timestamps: true });

// HOW USED: speeds the /orders history query (user filter + newest-first sort).
orderSchema.index({ user: 1, createdAt: -1 });

// HOW USED: speeds admin order lists filtered by orderStatus.
orderSchema.index({ orderStatus: 1 });

const Order = mongoose.model('Order', orderSchema);
export default Order;
