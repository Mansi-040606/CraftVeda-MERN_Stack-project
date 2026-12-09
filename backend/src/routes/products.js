import express from 'express';
import { body } from 'express-validator';
import Product from '../models/Product.js';
import ProductCategory from '../models/ProductCategory.js';
import Artisan from '../models/Artisan.js';
import { protect, adminOnly, artisanOnly } from '../middleware/auth.js';
import validate from '../middleware/validate.js';
import catchAsync from '../utils/catchAsync.js';
import ApiError from '../utils/ApiError.js';
import {
  requireCloudinary,
  handleUpload,
  validateImageFiles,
  uploadImageBuffers,
  destroyImageByUrl,
  destroyImageUrls,
  PRODUCT_FOLDER,
  MAX_IMAGES_PER_PRODUCT
} from '../utils/images.js';

// UI USED IN:
// Public /products and /product/:id; admin /admin/products;
// artisan /artisan/products and /artisan/products/:id/edit.
// HOW USED: protect/adminOnly/artisanOnly gate writes; express-validator + validate
// check bodies; catchAsync forwards errors; Cloudinary helpers handle images.
// MAIN QUERY PURPOSE: filter/sort/paginate products, ownership checks, CRUD, image ops.
const router = express.Router();

// HOW USED: loads the Artisan profile of the logged-in user for write routes.
// Returns null for admins, because admins manage products of any artisan.
const getOwnArtisan = async (req) => {
  if (req.user.role === 'ADMIN') return null;

  // QUERY: main — find artisan profile linked to the logged-in user.
  const artisan = await Artisan.findOne({ user: req.user._id });
  if (!artisan) throw new ApiError(403, 'You need an artisan profile to manage products');
  return artisan;
};

// HOW USED: loads a product and ensures the current user may change it (owner or admin).
const findOwnedProduct = async (req, id) => {

  // QUERY: main — fetch product by id for ownership verification.
  const product = await Product.findById(id);
  if (!product) throw new ApiError(404, 'Product not found');
  if (req.user.role === 'ADMIN') return product;

  const artisan = await getOwnArtisan(req);
  if (!product.artisan.equals(artisan._id)) {
    throw new ApiError(403, 'You can only manage your own products');
  }
  return product;
};

// HOW USED: express-validator chain run by `validate` middleware before POST/PUT / handlers.
// WHERE USED: artisan create/edit form on /artisan/products/:id/edit and admin product forms.
const productValidators = [
  body('name')
    .notEmpty().withMessage('Name is required').bail()
    .isString().withMessage('Name must be a string').bail()
    .trim()
    .isLength({ min: 2 }).withMessage('Name must be at least 2 characters'),
  body('description')
    .notEmpty().withMessage('Description is required').bail()
    .isString().withMessage('Description must be a string')
    .trim(),
  body('price')
    .notEmpty().withMessage('Price is required').bail()
    .isFloat({ gt: 0 }).withMessage('Price must be greater than 0'),
  body('category')
    .notEmpty().withMessage('Category is required').bail()
    .isString().withMessage('Category must be a string').bail()
    .trim()
    .custom(async (name) => {
      if (!await ProductCategory.exists({ name })) {
        throw new Error('Select an available product category');
      }
      return true;
    }),
  body('craftType')
    .notEmpty().withMessage('Craft type is required').bail()
    .isString().withMessage('Craft type must be a string')
    .trim(),
  body('stock')
    .notEmpty().withMessage('Stock is required').bail()
    .isInt({ min: 0 }).withMessage('Stock must be an integer greater than or equal to 0'),
  body('images')
    .optional()
    .isArray().withMessage('Images must be an array'),
  body('isCustomizable')
    .optional()
    .isBoolean().withMessage('isCustomizable must be a boolean'),
  // HOW USED: admin may set/change owning artisan; must be a valid id when provided.
  // Required-ness is enforced in POST — PUT stays a partial-safe update.
  body('artisan')
    .optional({ values: 'falsy' })
    .isMongoId().withMessage('Artisan must be a valid id')
];

// WHERE USED: GET /api/products — /products list page (filters, search, sort, pagination).
// HOW USED: public, no auth; query-string filters only; lean payload for cards.
router.get('/', catchAsync(async (req, res) => {
  const { page = 1, limit = 12, category, craftType, minPrice, maxPrice, search, sort = '-createdAt' } = req.query;

  const query = { isActive: true };

  if (category) query.category = category;
  if (craftType) query.craftType = craftType;
  if (minPrice || maxPrice) {
    query.price = {};
    if (minPrice) query.price.$gte = Number(minPrice);
    if (maxPrice) query.price.$lte = Number(maxPrice);
  }
  if (search) {
    query.$text = { $search: search };
  }

  // QUERY: main — active-product count for /products page numbers and total.
  const total = await Product.countDocuments(query);

  // QUERY: main — active products with filters, selected fields, artisan name,
  // sorting and pagination. lean + field selection + 2 images keeps the card
  // payload small (cards show images[0]; [1] covers retry).
  const products = await Product.find(query)
    .select('name price category craftType stock images artisan')
    .populate('artisan', 'businessName')
    .sort(sort)
    .skip((page - 1) * limit)
    .limit(Number(limit))
    .lean()
    .then((docs) =>
      docs.map((doc) => ({ ...doc, images: (doc.images || []).slice(0, 2) }))
    );

  res.json({
    success: true,
    products,
    page: Number(page),
    pages: Math.ceil(total / limit),
    total
  });
}));

// WHERE USED: GET /api/products/admin — /admin/products management table.
// HOW USED: protect + adminOnly; search/isActive query filters; includes inactive listings.
router.get('/admin', protect, adminOnly, catchAsync(async (req, res) => {
  const { page = 1, limit = 20, search, isActive } = req.query;

  const query = {};
  if (isActive !== undefined && isActive !== '') query.isActive = isActive === 'true';
  if (search) {
    const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    query.$or = [{ name: regex }, { category: regex }, { craftType: regex }];
  }

  // QUERY: main — total products for /admin/products pagination, active and inactive.
  const total = await Product.countDocuments(query);

  // QUERY: main — admin product list with artisan details, newest first.
  const products = await Product.find(query)
    .populate('artisan', 'businessName profileImage')
    .sort('-createdAt')
    .skip((page - 1) * limit)
    .limit(Number(limit));

  res.json({
    success: true,
    products,
    page: Number(page),
    pages: Math.ceil(total / limit),
    total
  });
}));

// WHERE USED: GET /api/products/mine — /artisan/products list (own listings incl. inactive).
// HOW USED: protect + artisanOnly; artisan profile loaded first, then owner filter.
router.get('/mine', protect, artisanOnly, catchAsync(async (req, res) => {
  const artisan = await getOwnArtisan(req);
  if (!artisan) throw new ApiError(403, 'You need an artisan profile to manage products');

  const { page = 1, limit = 20, search, isActive } = req.query;

  const query = { artisan: artisan._id };
  if (isActive !== undefined && isActive !== '') query.isActive = isActive === 'true';
  if (search) {
    const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    query.$or = [{ name: regex }, { category: regex }, { craftType: regex }];
  }

  // QUERY: main — total products owned by this artisan for /artisan/products pagination.
  const total = await Product.countDocuments(query);

  // QUERY: main — logged-in artisan's own products, including inactive listings.
  const products = await Product.find(query)
    .sort('-createdAt')
    .skip((page - 1) * limit)
    .limit(Number(limit));

  res.json({
    success: true,
    products,
    page: Number(page),
    pages: Math.ceil(total / limit),
    total
  });
}));

// WHERE USED: GET /api/products/mine/:id — /artisan/products/:id/edit form load.
// HOW USED: protect + artisanOnly; ownership checked here so a non-owner never
// sees the document (even inactive ones).
router.get('/mine/:id', protect, artisanOnly, catchAsync(async (req, res) => {
  const artisan = await getOwnArtisan(req);
  if (!artisan) throw new ApiError(403, 'You need an artisan profile to manage products');

  // QUERY: main — fetch one product then verify it belongs to this artisan.
  const product = await Product.findById(req.params.id);
  if (!product) throw new ApiError(404, 'Product not found');
  if (!product.artisan.equals(artisan._id)) {
    throw new ApiError(403, 'You can only manage your own products');
  }

  res.json({ success: true, product });
}));

// WHERE USED: GET /api/products/:id — /product/:id detail page.
// HOW USED: public, no auth; 404 when missing.
router.get('/:id', catchAsync(async (req, res) => {

  // QUERY: main — load one product with maker + GI heritage for the detail page.
  // `user` lets the frontend detect artisan ownership; giTag powers the
  // "Craft heritage" block; extra artisan fields power "Meet the maker".
  const product = await Product.findById(req.params.id)
    .populate('artisan', 'businessName story profileImage coverImage location user craftTypes isVerified rating reviewCount yearsOfExperience')
    .populate('giTag', 'name type description location history significance technique products');

  if (!product) throw new ApiError(404, 'Product not found');

  res.json({ success: true, product });
}));

// WHERE USED: POST /api/products — create form on /artisan/products (and admin /admin/products).
// HOW USED: protect + artisanOnly + productValidators + validate; artisan forced to owner
// unless admin supplies an explicit artisan id.
router.post('/', protect, artisanOnly, productValidators, validate, catchAsync(async (req, res) => {
  const body = { ...req.body };

  if (req.user.role === 'ADMIN') {
    // HOW USED: admin must point the product at an existing artisan.
    if (!body.artisan) throw new ApiError(400, 'Artisan id is required');

    // QUERY: main — confirm target artisan exists before creating.
    const artisan = await Artisan.findById(body.artisan);
    if (!artisan) throw new ApiError(404, 'Artisan not found');
  } else {
    // HOW USED: artisan always owns what they create; ignore any client artisan id.
    const artisan = await getOwnArtisan(req);
    body.artisan = artisan._id;
  }

  // QUERY: main — insert the new product document.
  const product = await Product.create(body);
  res.status(201).json({ success: true, product });
}));

// WHERE USED: PUT /api/products/:id — full edit on /artisan/products/:id/edit.
// HOW USED: protect + artisanOnly + productValidators + validate; only admin may reassign artisan.
router.put('/:id', protect, artisanOnly, productValidators, validate, catchAsync(async (req, res) => {
  const product = await findOwnedProduct(req, req.params.id);

  const updates = { ...req.body };
  // HOW USED: only an admin may move a product to a different artisan.
  if (req.user.role !== 'ADMIN') delete updates.artisan;

  // QUERY: main — apply full updates with validation and return the new doc.
  const updated = await Product.findByIdAndUpdate(product._id, updates, { new: true, runValidators: true });
  res.json({ success: true, product: updated });
}));

// WHERE USED: PATCH /api/products/:id — stock/active toggles on /artisan/products and /admin/products.
// HOW USED: protect + artisanOnly + isActive/stock validators; partial update only.
router.patch('/:id', protect, artisanOnly, [
  body('isActive').optional().isBoolean().withMessage('isActive must be a boolean'),
  body('stock').optional().isInt({ min: 0 }).withMessage('Stock must be an integer greater than or equal to 0')
], validate, catchAsync(async (req, res) => {
  const product = await findOwnedProduct(req, req.params.id);

  const updates = {};
  if (req.body.isActive !== undefined) updates.isActive = req.body.isActive;
  if (req.body.stock !== undefined) updates.stock = req.body.stock;
  if (Object.keys(updates).length === 0) throw new ApiError(400, 'No valid fields to update');

  // QUERY: main — apply isActive/stock change with validators on.
  const updated = await Product.findByIdAndUpdate(product._id, updates, { new: true, runValidators: true });
  res.json({ success: true, product: updated });
}));

// WHERE USED: POST /api/products/:id/duplicate — duplicate button on /artisan/products.
// HOW USED: protect + artisanOnly; copy starts hidden (isActive: false), images not copied.
router.post('/:id/duplicate', protect, artisanOnly, catchAsync(async (req, res) => {
  const product = await findOwnedProduct(req, req.params.id);
  const source = product.toObject();

  // QUERY: main — insert cloned draft product owned by the same artisan.
  const copy = await Product.create({
    name: `Copy of ${source.name}`,
    description: source.description,
    price: source.price,
    category: source.category,
    craftType: source.craftType,
    material: source.material,
    dimensions: source.dimensions,
    weight: source.weight,
    color: source.color,
    stock: source.stock,
    tags: source.tags,
    isCustomizable: source.isCustomizable,
    customizationOptions: source.customizationOptions,
    giTag: source.giTag,
    artisan: source.artisan,
    images: [],
    isActive: false
  });

  res.status(201).json({ success: true, product: copy });
}));

// WHERE USED: POST /api/products/:id/images — image gallery upload on /artisan/products/:id/edit.
// HOW USED: protect + artisanOnly + requireCloudinary + handleUpload('images', max);
// files validated before any Cloudinary write.
router.post(
  '/:id/images',
  protect,
  artisanOnly,
  requireCloudinary,
  handleUpload('images', MAX_IMAGES_PER_PRODUCT),
  catchAsync(async (req, res) => {
    const product = await findOwnedProduct(req, req.params.id);
    const files = validateImageFiles(req.files);

    const used = (product.images || []).length;
    const room = MAX_IMAGES_PER_PRODUCT - used;
    if (room <= 0) {
      throw new ApiError(400, `A product can have at most ${MAX_IMAGES_PER_PRODUCT} images`);
    }
    if (files.length > room) {
      throw new ApiError(
        400,
        `A product can have at most ${MAX_IMAGES_PER_PRODUCT} images — ${room} more allowed`
      );
    }

    // HOW USED: all files validated first so a bad file never leaves half-uploaded assets.
    // QUERY: main — upload image buffers to the Cloudinary product folder.
    const uploaded = await uploadImageBuffers(files, { folder: PRODUCT_FOLDER });
    product.images = [...(product.images || []), ...uploaded.map((item) => item.secure_url)];

    // QUERY: persist the expanded images array on the product document.
    await product.save();

    res.status(201).json({ success: true, product });
  })
);

// WHERE USED: DELETE /api/products/:id/images — remove-image button (body { url }) on edit page.
// HOW USED: protect + artisanOnly; local removal always succeeds, remote delete is best-effort.
router.delete('/:id/images', protect, artisanOnly, catchAsync(async (req, res) => {
  const product = await findOwnedProduct(req, req.params.id);
  const url = typeof req.body?.url === 'string' ? req.body.url.trim() : '';
  if (!url) throw new ApiError(400, 'Image url is required');

  const images = product.images || [];
  if (!images.includes(url)) throw new ApiError(404, 'Image not found on this product');

  product.images = images.filter((image) => image !== url);

  // QUERY: main — save product with the removed image URL.
  await product.save();

  // HOW USED: best-effort remote delete — local removal never fails because of it.
  await destroyImageByUrl(url);

  res.json({ success: true, product });
}));

// WHERE USED: PUT /api/products/:id/images/order — drag-reorder gallery on edit page
// (first entry becomes the cover image).
// HOW USED: protect + artisanOnly + array validators; must be same set of current URLs.
router.put('/:id/images/order', protect, artisanOnly, [
  body('images').isArray({ min: 1 }).withMessage('images must be a non-empty array'),
  body('images.*').isString().withMessage('images must contain only URLs')
], validate, catchAsync(async (req, res) => {
  const product = await findOwnedProduct(req, req.params.id);
  const current = product.images || [];
  const next = req.body.images;

  const sameSet =
    next.length === current.length &&
    [...next].sort().join('\n') === [...current].sort().join('\n');
  if (!sameSet) {
    throw new ApiError(400, 'The new order must contain exactly the current images');
  }

  product.images = next;

  // QUERY: main — persist reordered images array.
  await product.save();

  res.json({ success: true, product });
}));

// WHERE USED: DELETE /api/products/:id — delete button on /artisan/products and /admin/products.
// HOW USED: protect + artisanOnly + ownership check; Cloudinary cleanup never throws.
router.delete('/:id', protect, artisanOnly, catchAsync(async (req, res) => {
  const product = await findOwnedProduct(req, req.params.id);

  // QUERY: main — permanently remove the product document.
  await Product.findByIdAndDelete(product._id);

  // HOW USED: Cloudinary failures never fail the product delete.
  await destroyImageUrls(product.images || []);

  res.json({ success: true, message: 'Product deleted' });
}));

export default router;
