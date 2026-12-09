import express from 'express';
import mongoose from 'mongoose';
import { body } from 'express-validator';
import GITag from '../models/GITag.js';
import Product from '../models/Product.js';
import Artisan from '../models/Artisan.js';
import { protect, adminOnly } from '../middleware/auth.js';
import validate from '../middleware/validate.js';
import catchAsync from '../utils/catchAsync.js';
import ApiError from '../utils/ApiError.js';

// UI USED IN:
// /gi-search (public GI catalogue + search) and product detail GI block;
// /admin/gi-tags (admin CRUD + active toggle).
// HOW USED: protect/adminOnly gate admin routes; express-validator + validate
// on bodies; public list filters state/type/search; catchAsync for errors.
// MAIN QUERY PURPOSE: paginated GITag find/count, create/update, detail with
// linked artisans.
const router = express.Router();

// WHERE USED: GET /api/gi-tags/admin — /admin/gi-tags management table.
// HOW USED: protect + adminOnly; search regex on name/type/state; paging.
router.get('/admin', protect, adminOnly, catchAsync(async (req, res) => {
  const { page = 1, limit = 20, search } = req.query;
  const query = {};
  if (search) {
    const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    query.$or = [{ name: regex }, { type: regex }, { 'location.state': regex }];
  }

  // QUERY: main — count GI tags matching the admin search for pagination.
  const total = await GITag.countDocuments(query);

  // QUERY: main — paged GI tag list sorted alphabetically for /admin/gi-tags.
  const giTags = await GITag.find(query)
    .sort('name')
    .skip((page - 1) * limit)
    .limit(Number(limit));

  res.json({ success: true, giTags, page: Number(page), pages: Math.ceil(total / limit), total });
}));

// WHERE USED: GET /api/gi-tags/admin/:id — admin GI tag detail and edit pages.
// HOW USED: protect + adminOnly; includes linked artisans for the detail view.
router.get('/admin/:id', protect, adminOnly, catchAsync(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new ApiError(400, 'Invalid GI tag id');

  const giTag = await GITag.findById(req.params.id)
    .populate('artisans', 'businessName profileImage');
  if (!giTag) throw new ApiError(404, 'GI Tag not found');

  res.json({ success: true, giTag });
}));

// WHERE USED: POST /api/gi-tags — "New GI tag" form on /admin/gi-tags.
// HOW USED: protect + adminOnly + field validators + validate; defaults active.
router.post('/', protect, adminOnly, [
  body('name').trim().notEmpty().withMessage('Name is required'),
  body('type').trim().notEmpty().withMessage('Type is required'),
  body('description').trim().notEmpty().withMessage('Description is required'),
  body('location.state').trim().notEmpty().withMessage('State is required'),
  body('isActive').optional().isBoolean()
], validate, catchAsync(async (req, res) => {
  const { name, type, description, location, products, history, significance, technique, wikipediaUrl, isActive } = req.body;

  // QUERY: main — insert the new GI tag document.
  const giTag = await GITag.create({
    name,
    type,
    description,
    location: {
      state: location?.state?.trim(),
      district: location?.district?.trim() || undefined,
      region: location?.region?.trim() || undefined
    },
    products: Array.isArray(products) ? products.map((p) => String(p).trim()).filter(Boolean) : [],
    history,
    significance,
    technique,
    wikipediaUrl,
    isActive: isActive !== undefined ? Boolean(isActive) : true
  });
  res.status(201).json({ success: true, giTag });
}));

// WHERE USED: PUT /api/gi-tags/:id — edit form on /admin/gi-tags.
// HOW USED: protect + adminOnly + optional field validators + validate;
// only allowlisted body keys are applied.
router.put('/:id', protect, adminOnly, [
  body('name').optional().trim().notEmpty().withMessage('Name cannot be empty'),
  body('type').optional().trim().notEmpty().withMessage('Type cannot be empty'),
  body('description').optional().trim().notEmpty().withMessage('Description cannot be empty'),
  body('location').optional().isObject(),
  body('isActive').optional().isBoolean()
], validate, catchAsync(async (req, res) => {
  const allowed = ['name', 'type', 'description', 'location', 'products', 'history', 'significance', 'technique', 'wikipediaUrl', 'isActive'];
  const updates = {};
  for (const key of allowed) {
    if (req.body[key] !== undefined) updates[key] = req.body[key];
  }

  // QUERY: main — apply allowlisted updates with validation, return new doc.
  const giTag = await GITag.findByIdAndUpdate(req.params.id, updates, { new: true, runValidators: true });
  if (!giTag) throw new ApiError(404, 'GI Tag not found');
  res.json({ success: true, giTag });
}));

// WHERE USED: PATCH /api/gi-tags/:id — active/inactive switch on /admin/gi-tags.
// HOW USED: protect + adminOnly + isActive validator; isActive required.
router.patch('/:id', protect, adminOnly, [
  body('isActive').optional().isBoolean().withMessage('isActive must be a boolean')
], validate, catchAsync(async (req, res) => {
  if (req.body.isActive === undefined) throw new ApiError(400, 'isActive is required');

  // QUERY: main — flip only the isActive flag on the GI tag.
  const giTag = await GITag.findByIdAndUpdate(req.params.id, { isActive: req.body.isActive }, { new: true, runValidators: true });
  if (!giTag) throw new ApiError(404, 'GI Tag not found');
  res.json({ success: true, giTag });
}));

// WHERE USED: DELETE /api/gi-tags/:id — admin GI tag management.
// HOW USED: protect + adminOnly; refuses deletion while products or artisans
// still reference the tag, preventing dangling GI tag references.
router.delete('/:id', protect, adminOnly, catchAsync(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new ApiError(400, 'Invalid GI tag id');

  const giTag = await GITag.findById(req.params.id);
  if (!giTag) throw new ApiError(404, 'GI Tag not found');

  const [productCount, artisanCount] = await Promise.all([
    Product.countDocuments({ giTag: giTag._id }),
    Artisan.countDocuments({ giTag: giTag._id })
  ]);
  if (productCount || artisanCount || giTag.artisans.length) {
    throw new ApiError(409, 'Remove this GI tag from linked products and artisans before deleting it');
  }

  await giTag.deleteOne();
  res.json({ success: true, message: 'GI tag deleted' });
}));

// HOW USED: craft types accepted by the public list filter. The GITag model
// stores `type` as a free string, so unknown values are ignored instead of erroring.
const GI_TYPES = ['textiles', 'pottery', 'jewelry', 'woodwork', 'metalwork', 'painting', 'sculpture', 'embroidery', 'other'];

// WHERE USED: GET /api/gi-tags — /gi-search page (state/type/search filters).
// HOW USED: public, no auth; only active tags; invalid type silently dropped.
router.get('/', catchAsync(async (req, res) => {
  const { page = 1, limit = 12, state, search } = req.query;
  const type = typeof req.query.type === 'string' ? req.query.type.trim().toLowerCase() : '';

  const query = { isActive: true };

  if (state) query['location.state'] = state;
  if (type && GI_TYPES.includes(type)) {
    query.type = new RegExp(`^${type.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');
  }
  if (search) {
    query.$text = { $search: search };
  }

  // QUERY: main — count active GI tags for /gi-search pagination.
  const total = await GITag.countDocuments(query);

  // QUERY: main — paged active GI tags sorted by name for the search grid.
  const giTags = await GITag.find(query)
    .sort('name')
    .skip((page - 1) * limit)
    .limit(Number(limit));

  res.json({
    success: true,
    giTags,
    page: Number(page),
    pages: Math.ceil(total / limit),
    total
  });
}));

// WHERE USED: GET /api/gi-tags/:id — GI detail shown from /gi-search and
// product detail "Craft heritage" block.
// HOW USED: public; 404 when missing; artisans populated for attribution.
router.get('/:id', catchAsync(async (req, res) => {

  // QUERY: main — load one GI tag with linked artisan business names/images.
  const giTag = await GITag.findById(req.params.id)
    .populate('artisans', 'businessName profileImage');

  if (!giTag) throw new ApiError(404, 'GI Tag not found');

  res.json({ success: true, giTag });
}));

export default router;
