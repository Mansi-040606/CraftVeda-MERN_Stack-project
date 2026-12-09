import mongoose from 'mongoose';

const productCategorySchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  normalizedName: { type: String, required: true, trim: true, lowercase: true, unique: true }
}, { timestamps: true });

productCategorySchema.index({ name: 1 });

const ProductCategory = mongoose.model('ProductCategory', productCategorySchema);
export default ProductCategory;
