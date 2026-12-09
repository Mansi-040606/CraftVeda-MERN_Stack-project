import express from 'express';
import { body } from 'express-validator';
import Artisan from '../models/Artisan.js';
import Product from '../models/Product.js';
import User from '../models/User.js';
import { protect, allowRoles, artisanOnly } from '../middleware/auth.js';
import validate from '../middleware/validate.js';
import catchAsync from '../utils/catchAsync.js';
import ApiError from '../utils/ApiError.js';
import { getMyStats, getMyOrders } from '../controllers/artisanController.js';
import { myOrdersQueryValidators } from '../validators/artisanValidators.js';
import {
  requireCloudinary,
  handleUpload,
  validateImageFiles,
  uploadImageBuffers,
  destroyImageByUrl,
  PROFILE_FOLDER
} from '../utils/images.js';

// UI USED IN:
// /artisans list and /artisan/:id public profile; /become-artisan and
// /artisan/profile (own profile/images); /artisan/dashboard stats & orders.
// HOW USED: protect/artisanOnly/allowRoles gate routes; express-validator +
// validate on bodies; Cloudinary helpers for images; catchAsync for errors.
// MAIN QUERY PURPOSE: find/populate Artisan joined with User, create/update
// artisan profiles, list active products per artisan.
const router = express.Router();

// HOW USED: express-validator chain for POST / (create artisan profile).
// WHERE USED: /become-artisan form and admin-created artisan profiles.
const createArtisanValidators = [
  body('businessName')
    .notEmpty().withMessage('Business name is required').bail()
    .isString().withMessage('Business name must be a string').bail()
    .trim()
    .isLength({ min: 2 }).withMessage('Business name must be at least 2 characters'),
  body('description')
    .notEmpty().withMessage('Description is required').bail()
    .isString().withMessage('Description must be a string')
    .trim(),
  body('craftTypes')
    .notEmpty().withMessage('Craft types are required').bail()
    .isArray({ min: 1 }).withMessage('Craft types must be a non-empty array'),
  body('craftTypes.*')
    .isString().withMessage('Craft types must contain only strings').bail()
    .trim()
    .notEmpty().withMessage('Craft types cannot contain empty values'),
  body('user')
    .optional()
    .isMongoId().withMessage('User must be a valid id')
];

// WHERE USED: GET /api/artisans — public artisan directory and homepage count.
// HOW USED: public, no auth; lists profiles for users currently holding the ARTISAN role.
router.get('/', catchAsync(async (req, res) => {
  const { page = 1, limit = 12, city, state, craftType, search, sort = '-createdAt' } = req.query;

  const artisanUserIds = await User.distinct('_id', { role: 'ARTISAN' });
  const query = { user: { $in: artisanUserIds } };

  if (city) query['location.city'] = new RegExp(city, 'i');
  if (state) query['location.state'] = new RegExp(state, 'i');
  if (craftType) query.craftTypes = craftType;
  if (search) {
    query.$or = [
      { businessName: { $regex: search, $options: 'i' } },
      { description: { $regex: search, $options: 'i' } }
    ];
  }

  // QUERY: main — count matching profiles linked to current ARTISAN accounts.
  const total = await Artisan.countDocuments(query);

  // QUERY: main — paged artisan list with only public applicant name and avatar.
  const artisans = await Artisan.find(query)
    .populate('user', 'name avatar')
    .sort(sort)
    .skip((page - 1) * limit)
    .limit(Number(limit));

  res.json({
    success: true,
    artisans,
    page: Number(page),
    pages: Math.ceil(total / limit),
    total
  });
}));

// WHERE USED: GET /api/artisans/me — /artisan/profile edit page load (own profile).
// HOW USED: protect + artisanOnly; never reachable via /:id; 403 without profile.
router.get('/me', protect, artisanOnly, catchAsync(async (req, res) => {

  // QUERY: main — find artisan owned by logged-in user with user details populated.
  const artisan = await Artisan.findOne({ user: req.user._id })
    .populate('user', 'name email phone avatar');
  if (!artisan) throw new ApiError(403, 'You need an artisan profile to view this');
  res.json({ success: true, artisan });
}));

// WHERE USED: GET /api/artisans/me/stats — /artisan/dashboard KPI cards.
// HOW USED: protect + artisanOnly; DB queries live in artisanController.getMyStats.
router.get('/me/stats', protect, artisanOnly, getMyStats);

// WHERE USED: GET /api/artisans/me/orders — /artisan/orders list (own sales orders).
// HOW USED: protect + artisanOnly + myOrdersQueryValidators + validate;
// DB queries live in artisanController.getMyOrders.
router.get('/me/orders', protect, artisanOnly, myOrdersQueryValidators, validate, getMyOrders);

// HOW USED: owner-only helper — artisan profile always looked up from the
// logged-in user, never from a client-supplied id.
const ownArtisanOr403 = async (req) => {

  // QUERY: main — find artisan profile of the logged-in user for image uploads.
  const artisan = await Artisan.findOne({ user: req.user._id });
  if (!artisan) throw new ApiError(403, 'You need an artisan profile to manage images');
  return artisan;
};

// HOW USED: shared handler factory for profile-image and cover-image uploads.
// WHERE USED: /artisan/profile image upload buttons.
const saveProfileImage = (field) => async (req, res) => {
  const artisan = await ownArtisanOr403(req);
  const files = validateImageFiles(req.files);
  if (files.length !== 1) throw new ApiError(400, 'Upload exactly one image');

  // QUERY: upload image buffers to Cloudinary profile folder.
  const [uploaded] = await uploadImageBuffers(files, { folder: PROFILE_FOLDER });
  const previous = artisan[field];
  artisan[field] = uploaded.secure_url;

  // QUERY: main — save new image URL on the artisan document.
  await artisan.save();

  // HOW USED: replace old remote copy only when it is a different asset.
  if (previous && previous !== uploaded.secure_url) {
    await destroyImageByUrl(previous);
  }

  res.json({ success: true, artisan });
};

// WHERE USED: POST /api/artisans/me/profile-image — /artisan/profile avatar upload.
// HOW USED: protect + artisanOnly + requireCloudinary + handleUpload('image', 1).
router.post('/me/profile-image', protect, artisanOnly, requireCloudinary,
  handleUpload('image', 1), catchAsync(saveProfileImage('profileImage')));

// WHERE USED: POST /api/artisans/me/cover-image — /artisan/profile cover upload.
// HOW USED: protect + artisanOnly + requireCloudinary + handleUpload('image', 1).
router.post('/me/cover-image', protect, artisanOnly, requireCloudinary,
  handleUpload('image', 1), catchAsync(saveProfileImage('coverImage')));

// WHERE USED: GET /api/artisans/:id — /artisan/:id public profile page.
// HOW USED: public, no auth; 404 when missing.
router.get('/:id', catchAsync(async (req, res) => {

  // QUERY: main — load one profile only if its linked user is still an artisan.
  const artisan = await Artisan.findById(req.params.id)
    .populate({ path: 'user', select: 'name avatar', match: { role: 'ARTISAN' } });

  if (!artisan || !artisan.user) throw new ApiError(404, 'Artisan not found');

  res.json({ success: true, artisan });
}));

// WHERE USED: GET /api/artisans/:id/products — "Products by this artisan" section
// on /artisan/:id.
// HOW USED: public; only active products are returned.
router.get('/:id/products', catchAsync(async (req, res) => {

  // QUERY: main — active products belonging to this artisan.
  const products = await Product.find({ artisan: req.params.id, isActive: true });
  res.json({ success: true, products });
}));

// WHERE USED: POST /api/artisans — /become-artisan submit (and admin-created profiles).
// HOW USED: protect + allowRoles('ARTISAN','ADMIN') + createArtisanValidators + validate;
// non-admin path always binds profile to the logged-in user.
router.post('/', protect, allowRoles('ARTISAN', 'ADMIN'), createArtisanValidators, validate, catchAsync(async (req, res) => {
  const body = { ...req.body };

  if (req.user.role === 'ADMIN') {
    if (!body.user) throw new ApiError(400, 'User id is required');

    // QUERY: main — confirm the target user exists before creating their profile.
    const userExists = await User.findById(body.user);
    if (!userExists) throw new ApiError(404, 'User not found');

    // QUERY: ensure the user does not already have an artisan profile.
    const existingForUser = await Artisan.findOne({ user: body.user });
    if (existingForUser) throw new ApiError(400, 'This user already has an artisan profile');
  } else {
    // HOW USED: an artisan profile always belongs to the logged-in user.
    // QUERY: ensure the logged-in user does not already have a profile.
    const existingForUser = await Artisan.findOne({ user: req.user._id });
    if (existingForUser) throw new ApiError(400, 'You already have an artisan profile');
    body.user = req.user._id;
  }

  // QUERY: main — insert the new artisan profile document.
  const artisan = await Artisan.create(body);
  res.status(201).json({ success: true, artisan });
}));

// WHERE USED: PUT /api/artisans/:id — /artisan/profile save (and admin edits).
// HOW USED: protect + allowRoles('ARTISAN','ADMIN'); owner-or-admin check;
// `user` field can never be transferred.
router.put('/:id', protect, allowRoles('ARTISAN', 'ADMIN'), catchAsync(async (req, res) => {

  // QUERY: main — load artisan to verify edit permission.
  const artisan = await Artisan.findById(req.params.id);
  if (!artisan) throw new ApiError(404, 'Artisan not found');

  // HOW USED: artisans may only edit their own profile; admins may edit any.
  const isOwner = artisan.user.equals(req.user._id);
  if (req.user.role !== 'ADMIN' && !isOwner) {
    throw new ApiError(403, 'You can only edit your own profile');
  }

  const updates = { ...req.body };
  // HOW USED: a profile can never be transferred to another user.
  delete updates.user;

  // QUERY: main — apply updates with validation and return the new doc.
  const updated = await Artisan.findByIdAndUpdate(artisan._id, updates, { new: true, runValidators: true });
  res.json({ success: true, artisan: updated });
}));

export default router;
