import express from 'express';
import { body } from 'express-validator';
import CraftStory from '../models/CraftStory.js';
import { protect, adminOnly } from '../middleware/auth.js';
import validate from '../middleware/validate.js';
import catchAsync from '../utils/catchAsync.js';
import ApiError from '../utils/ApiError.js';

// UI USED IN:
// /stories list and /stories/:slug detail (public);
// /admin/stories create/edit/delete (admin).
// HOW USED: protect/adminOnly gate admin routes; express-validator + validate
// on bodies; slugify keeps URL slugs clean; catchAsync for errors.
// MAIN QUERY PURPOSE: paginated story list, find by slug, admin CRUD.
const router = express.Router();
const CATEGORIES = ['history', 'technique', 'artisan-story', 'heritage', 'preservation', 'other'];

// HOW USED: lowercases and hyphenates a title/slug for URL-safe story slugs.
const slugify = (text) =>
  String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

// HOW USED: copies only allowlisted body fields so clients cannot set author/ids.
const pickStoryFields = (bodyData) => {
  const allowed = [
    'title', 'slug', 'content', 'excerpt', 'coverImage',
    'category', 'craftType', 'region', 'featured', 'publishedAt',
    'tags', 'readTime'
  ];
  const out = {};
  for (const key of allowed) {
    if (bodyData[key] !== undefined) out[key] = bodyData[key];
  }
  return out;
};

// HOW USED: express-validator chain for POST / (create story).
// WHERE USED: /admin/stories new-story form.
const createValidators = [
  body('title').trim().notEmpty().withMessage('Title is required'),
  body('content').trim().notEmpty().withMessage('Content is required'),
  body('slug').optional().isString().trim(),
  body('excerpt').optional().isString().trim().isLength({ max: 300 }).withMessage('Excerpt must be 300 characters or fewer'),
  body('category').optional().isIn(CATEGORIES).withMessage(`Category must be one of: ${CATEGORIES.join(', ')}`),
  body('featured').optional().isBoolean(),
  body('readTime').optional().isInt({ min: 1 }).withMessage('Read time must be at least 1 minute')
];

// HOW USED: express-validator chain for PUT /:id (partial-safe story update).
// WHERE USED: /admin/stories edit form.
const updateValidators = [
  body('title').optional().isString().trim().notEmpty().withMessage('Title cannot be empty'),
  body('content').optional().isString().trim().notEmpty().withMessage('Content cannot be empty'),
  body('slug').optional().isString().trim().notEmpty().withMessage('Slug cannot be empty'),
  body('excerpt').optional().isString().trim().isLength({ max: 300 }).withMessage('Excerpt must be 300 characters or fewer'),
  body('category').optional().isIn(CATEGORIES).withMessage(`Category must be one of: ${CATEGORIES.join(', ')}`),
  body('featured').optional().isBoolean(),
  body('readTime').optional().isInt({ min: 1 }).withMessage('Read time must be at least 1 minute')
];

// WHERE USED: GET /api/craft-stories — /stories list page (category/featured filters).
// HOW USED: public, no auth; paging from query string.
router.get('/', catchAsync(async (req, res) => {
  const { page = 1, limit = 10, category, featured } = req.query;

  const query = {};
  if (category) query.category = category;
  if (featured === 'true') query.featured = true;

  // QUERY: main — count stories for /stories pagination totals.
  const total = await CraftStory.countDocuments(query);

  // QUERY: main — paged story list, newest first, for the stories grid.
  const stories = await CraftStory.find(query)
    .sort('-createdAt')
    .skip((page - 1) * limit)
    .limit(Number(limit));

  res.json({
    success: true,
    stories,
    page: Number(page),
    pages: Math.ceil(total / limit),
    total
  });
}));

// WHERE USED: GET /api/craft-stories/:slug — /stories/:slug article page.
// HOW USED: public; 404 when no story matches the slug.
router.get('/:slug', catchAsync(async (req, res) => {

  // QUERY: main — fetch one story by its URL slug.
  const story = await CraftStory.findOne({ slug: req.params.slug });

  if (!story) throw new ApiError(404, 'Story not found');

  res.json({ success: true, story });
}));

// WHERE USED: POST /api/craft-stories — new-story form on /admin/stories.
// HOW USED: protect + adminOnly + createValidators + validate; slug auto-uniquified.
router.post('/', protect, adminOnly, createValidators, validate, catchAsync(async (req, res) => {
  const payload = pickStoryFields(req.body);
  const baseSlug = slugify(payload.slug || payload.title) || `story-${Date.now()}`;

  // QUERY: main — check slug collision before insert to keep URLs unique.
  const collision = await CraftStory.exists({ slug: baseSlug });
  payload.slug = collision ? `${baseSlug}-${Date.now().toString(36)}` : baseSlug;
  payload.author = req.user._id;
  if (!payload.publishedAt) payload.publishedAt = new Date();

  // QUERY: main — insert the new CraftStory document.
  const story = await CraftStory.create(payload);
  res.status(201).json({ success: true, story });
}));

// WHERE USED: PUT /api/craft-stories/:id — edit form on /admin/stories.
// HOW USED: protect + adminOnly + updateValidators + validate; partial updates only.
router.put('/:id', protect, adminOnly, updateValidators, validate, catchAsync(async (req, res) => {
  const payload = pickStoryFields(req.body);
  if (payload.slug) payload.slug = slugify(payload.slug);

  // QUERY: main — apply story updates with validation, return the new doc.
  const story = await CraftStory.findByIdAndUpdate(req.params.id, payload, { new: true, runValidators: true });
  if (!story) throw new ApiError(404, 'Story not found');
  res.json({ success: true, story });
}));

// WHERE USED: DELETE /api/craft-stories/:id — delete button on /admin/stories.
// HOW USED: protect + adminOnly; 404 when the story does not exist.
router.delete('/:id', protect, adminOnly, catchAsync(async (req, res) => {

  // QUERY: main — permanently delete the story document.
  const story = await CraftStory.findByIdAndDelete(req.params.id);
  if (!story) throw new ApiError(404, 'Story not found');
  res.json({ success: true, message: 'Story deleted' });
}));

export default router;
