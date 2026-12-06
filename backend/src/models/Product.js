import mongoose from 'mongoose';

// WHERE USED: routes/products.js (catalog/detail/admin/artisan CRUD), routes/orders.js
// (checkout stock & price checks), routes/admin.js (stats), routes/artisans.js
// (artisan product counts), routes/certificates.js (cert against product),
// controllers/cartController.js, controllers/reviewController.js (rating
// aggregates), controllers/artisanController.js, scripts/warmImages.js (image warm).
// HOW USED: product catalog schema — pricing, stock, images, category/craft
// facets, GI tag link, customization options, denormalized rating fields.

const productSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  description: { type: String, required: true },
  price: { type: Number, required: true, min: 0 },
  images: [{ type: String }],
  category: { 
    type: String, 
    required: true,
    enum: ['textiles', 'pottery', 'jewelry', 'woodwork', 'metalwork', 'painting', 'sculpture', 'embroidery', 'other']
  },
  craftType: { type: String, required: true },
  material: { type: String },
  dimensions: {
    length: Number,
    width: Number,
    height: Number,
    unit: { type: String, default: 'cm' }
  },
  weight: { type: Number, unit: String },
  color: [{ type: String }],
  stock: { type: Number, default: 1, min: 0 },
  averageRating: { type: Number, default: 0 },
  reviewCount: { type: Number, default: 0 },
  artisan: { type: mongoose.Schema.Types.ObjectId, ref: 'Artisan', required: true },
  giTag: { type: mongoose.Schema.Types.ObjectId, ref: 'GITag' },
  isCustomizable: { type: Boolean, default: false },
  customizationOptions: [{
    name: String,
    options: [String],
    additionalPrice: Number
  }],
  tags: [{ type: String }],
  isActive: { type: Boolean, default: true },
  createdAt: { type: Date, default: Date.now }
}, { timestamps: true });

// HOW USED: full-text search on the product catalog (name/description/craftType).
productSchema.index({ name: 'text', description: 'text', craftType: 'text' });

// HOW USED: category facet filter on /products listings.
productSchema.index({ category: 1 });

// HOW USED: artisan's product list (mine/admin views) and populates.
productSchema.index({ artisan: 1 });

// HOW USED: price sort/filter on catalog listings.
productSchema.index({ price: 1 });

const Product = mongoose.model('Product', productSchema);
export default Product;
