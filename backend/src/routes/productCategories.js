import express from 'express';
import mongoose from 'mongoose';
import { body } from 'express-validator';
import Product from '../models/Product.js';
import ProductCategory from '../models/ProductCategory.js';
import { protect, adminOnly } from '../middleware/auth.js';
import validate from '../middleware/validate.js';
import catchAsync from '../utils/catchAsync.js';
import ApiError from '../utils/ApiError.js';
import { ensureDefaultProductCategories } from '../utils/productCategories.js';

const router = express.Router();

const nameValidator = body('name')
  .isString().withMessage('Category name must be a string').bail()
  .trim()
  .isLength({ min: 2, max: 40 }).withMessage('Category name must be 2 to 40 characters');

async function findNameConflict(name, exceptId) {
  const query = { normalizedName: name.trim().toLocaleLowerCase() };
  if (exceptId) query._id = { $ne: exceptId };
  return ProductCategory.exists(query);
}

router.get('/', catchAsync(async (req, res) => {
  await ensureDefaultProductCategories();
  const categories = await ProductCategory.find().sort({ name: 1 });
  res.json({ success: true, categories });
}));

router.post('/', protect, adminOnly, nameValidator, validate, catchAsync(async (req, res) => {
  const name = req.body.name.trim();
  if (await findNameConflict(name)) {
    throw new ApiError(409, 'A product category with this name already exists');
  }

  const category = await ProductCategory.create({
    name,
    normalizedName: name.toLocaleLowerCase()
  });
  res.status(201).json({ success: true, category });
}));

router.put('/:id', protect, adminOnly, nameValidator, validate, catchAsync(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new ApiError(400, 'Invalid category id');

  const category = await ProductCategory.findById(req.params.id);
  if (!category) throw new ApiError(404, 'Product category not found');

  const name = req.body.name.trim();
  if (await findNameConflict(name, category._id)) {
    throw new ApiError(409, 'A product category with this name already exists');
  }

  const previousName = category.name;
  if (previousName !== name) {
    await Product.updateMany({ category: previousName }, { $set: { category: name } });
    category.name = name;
    category.normalizedName = name.toLocaleLowerCase();
    await category.save();
  }

  res.json({ success: true, category });
}));

router.delete('/:id', protect, adminOnly, catchAsync(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new ApiError(400, 'Invalid category id');

  const category = await ProductCategory.findById(req.params.id);
  if (!category) throw new ApiError(404, 'Product category not found');

  const productCount = await Product.countDocuments({ category: category.name });
  if (productCount > 0) {
    throw new ApiError(409, `Cannot delete this category because ${productCount} product(s) use it`);
  }

  if (await ProductCategory.countDocuments() <= 1) {
    throw new ApiError(400, 'At least one product category must remain');
  }

  await category.deleteOne();
  res.json({ success: true, message: 'Product category deleted' });
}));

export default router;
