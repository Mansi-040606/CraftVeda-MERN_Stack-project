import mongoose from 'mongoose';

// WHERE USED: routes/giTags.js (public list/detail, admin CRUD); referenced as
// Product.giTag and Artisan.giTag refs populated in product/artisan views.
// HOW USED: Geographical Indication tag catalog — unique name, location facets,
// linked artisans, technique/history text and images.

const giTagSchema = new mongoose.Schema({
  name: { type: String, required: true, unique: true },
  type: { type: String, required: true },
  description: { type: String, required: true },
  location: {
    state: { type: String, required: true },
    district: String,
    region: String
  },
  products: [{ type: String }],
  artisans: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Artisan' }],
  history: { type: String },
  significance: { type: String },
  technique: { type: String },
  images: [{ type: String }],
  wikipediaUrl: String,
  isActive: { type: Boolean, default: true },
  createdAt: { type: Date, default: Date.now }
}, { timestamps: true });

// HOW USED: text search on GI tag name/description in catalog queries.
giTagSchema.index({ name: 'text', description: 'text' });

// HOW USED: state facet filter on GI tag listings.
giTagSchema.index({ 'location.state': 1 });

const GITag = mongoose.model('GITag', giTagSchema);
export default GITag;
