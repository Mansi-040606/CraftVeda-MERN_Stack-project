import mongoose from 'mongoose';

// WHERE USED: routes/craftStories.js (public list/detail by slug, admin CRUD).
// HOW USED: editorial craft-story schema — unique slug for permalinks,
// excerpt/cover/category/region fields, featured flag, publish date and author.

const craftStorySchema = new mongoose.Schema({
  title: { type: String, required: true },
  slug: { type: String, required: true, unique: true },
  content: { type: String, required: true },
  excerpt: { type: String, maxlength: 300 },
  coverImage: { type: String },
  category: { 
    type: String, 
    enum: ['history', 'technique', 'artisan-story', 'heritage', 'preservation', 'other'],
    default: 'heritage'
  },
  craftType: { type: String },
  region: { type: String },
  featured: { type: Boolean, default: false },
  publishedAt: { type: Date },
  author: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  tags: [{ type: String }],
  readTime: { type: Number },
  createdAt: { type: Date, default: Date.now }
}, { timestamps: true });

// HOW USED: category-filtered story listings.
craftStorySchema.index({ category: 1 });

// HOW USED: homepage featured-stories query.
craftStorySchema.index({ featured: 1 });

const CraftStory = mongoose.model('CraftStory', craftStorySchema);
export default CraftStory;
