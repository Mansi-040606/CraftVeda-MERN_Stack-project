import mongoose from 'mongoose';

// WHERE USED: controllers/workshopController.js (book/list/cancel/artisan
// booking management) and routes/payments.js (Cashfree verification/webhook updates)
// mounted by routes/workshops.js.
// HOW USED: workshop booking schema — chosen session slot, participant count,
// payment/status enums, join link, and post-workshop feedback.

const workshopBookingSchema = new mongoose.Schema({
  workshop: { type: mongoose.Schema.Types.ObjectId, ref: 'Workshop', required: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  scheduleDate: { type: Date, required: true },
  startTime: { type: String, required: true },
  endTime: { type: String, required: true },
  participants: { type: Number, default: 1 },
  amount: { type: Number, required: true },
  paymentStatus: { 
    type: String, 
    enum: ['pending', 'paid', 'failed', 'refunded'],
    default: 'pending'
  },
  paymentId: String,
  cashfreeOrderId: String,
  cashfreePaymentId: String,
  cashfreeAttemptCount: { type: Number, default: 0 },
  status: { 
    type: String, 
    enum: ['booked', 'confirmed', 'completed', 'cancelled'],
    default: 'booked'
  },
  joinLink: { type: String },
  materialsSent: { type: Boolean, default: false },
  feedback: {
    rating: Number,
    comment: String
  },
  createdAt: { type: Date, default: Date.now }
}, { timestamps: true });

// HOW USED: seat-availability checks for a workshop's session date.
workshopBookingSchema.index({ workshop: 1, scheduleDate: 1 });

// HOW USED: "my bookings" list per user.
workshopBookingSchema.index({ user: 1 });

const WorkshopBooking = mongoose.model('WorkshopBooking', workshopBookingSchema);
export default WorkshopBooking;
