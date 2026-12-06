import mongoose from 'mongoose';

// WHERE USED: routes/certificates.js (issue/list/verify certificates);
// Order.certificate is populated in routes/orders.js detail view.
// HOW USED: authenticity certificate schema — unique certificateNumber, QR
// code, authenticity hash, craft details and validity flag linking order +
// product + artisan + buyer.

const certificateSchema = new mongoose.Schema({
  order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true },
  product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
  artisan: { type: mongoose.Schema.Types.ObjectId, ref: 'Artisan', required: true },
  buyer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  certificateNumber: { type: String, required: true, unique: true },
  qrCode: { type: String },
  issuedAt: { type: Date, default: Date.now },
  authenticityHash: { type: String },
  craftDetails: {
    craftType: String,
    material: String,
    technique: String,
    origin: String
  },
  isValid: { type: Boolean, default: true }
}, { timestamps: true });

// HOW USED: public QR-scan verification lookup by qrCode.
certificateSchema.index({ qrCode: 1 });

const Certificate = mongoose.model('Certificate', certificateSchema);
export default Certificate;
