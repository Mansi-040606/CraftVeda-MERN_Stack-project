import ProductCategory from '../models/ProductCategory.js';

export const DEFAULT_PRODUCT_CATEGORIES = [
  'textiles',
  'pottery',
  'jewelry',
  'woodwork',
  'metalwork',
  'painting',
  'sculpture',
  'embroidery',
  'other',
  'Home decor'
];

let initialization;

export async function ensureDefaultProductCategories() {
  if (!initialization) {
    initialization = (async () => {
      if (await ProductCategory.exists({})) return;

      try {
        await ProductCategory.insertMany(DEFAULT_PRODUCT_CATEGORIES.map((name) => ({
          name,
          normalizedName: name.trim().toLocaleLowerCase()
        })), { ordered: false });
      } catch (error) {
        const duplicateOnly = error.code === 11000 ||
          (Array.isArray(error.writeErrors) &&
            error.writeErrors.length > 0 &&
            error.writeErrors.every((writeError) => writeError.code === 11000));
        if (!duplicateOnly) throw error;
      }
    })().catch((error) => {
      initialization = null;
      throw error;
    });
  }

  await initialization;
}
