import mongoose from 'mongoose';

// WHERE USED: routes/artisans.js (profile CRUD), routes/admin.js (stats),
// routes/artisanApplications.js (approval creates profile), routes/products.js
// (owner checks), controllers/workshopController.js, controllers/reviewController.js,
// controllers/cartController.js, controllers/artisanController.js, scripts/warmImages.js.
// HOW USED: artisan profile schema — business info, craft types, GeoJSON
// location, GI tag, bank details, verification flag and denormalized sales/
// rating counters.

const artisanSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  businessName: { type: String, required: true },
  description: { type: String, required: true },
  story: { type: String },
  profileImage: { type: String },
  coverImage: { type: String },
  craftTypes: [{ type: String, required: true }],
  skills: [{ type: String }],
  location: {
    type: { type: String, enum: ['Point'], default: 'Point' },
    coordinates: { type: [Number], default: [0, 0] },
    address: String,
    city: String,
    state: String,
    pincode: String
  },
  giTag: { type: mongoose.Schema.Types.ObjectId, ref: 'GITag' },
  yearsOfExperience: { type: Number },
  awards: [{ title: String, year: Number, description: String }],
  socialLinks: {
    instagram: String,
    facebook: String,
    website: String
  },
  bankDetails: {
    accountHolder: String,
    accountNumber: String,
    ifsc: String,
    bankName: String
  },
  isVerified: { type: Boolean, default: false },
  rating: { type: Number, default: 0 },
  reviewCount: { type: Number, default: 0 },
  totalProducts: { type: Number, default: 0 },
  totalSales: { type: Number, default: 0 },
  createdAt: { type: Date, default: Date.now }
}, { timestamps: true });

// HOW USED: geo/nearby artisan queries on the GeoJSON point.
artisanSchema.index({ location: '2dsphere' });

// HOW USED: craft-type facet filter on artisan listings.
artisanSchema.index({ craftTypes: 1 });

// HOW USED: city/state filter on artisan directory queries.
artisanSchema.index({ city: 1, state: 1 });

const Artisan = mongoose.model('Artisan', artisanSchema);
export default Artisan;
