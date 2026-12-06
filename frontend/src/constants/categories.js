// WHERE USED: Products page and Donate page (CATEGORIES); ProductCard,
// ProductDetail, VerifyCertificate (categoryLabel).
// HOW USED: shared product-category constants — CATEGORIES feeds <select>
// options and filters, categoryLabel maps a stored value to its display label.

// WHERE USED: pages/Products/index.jsx (category filter), pages/Donate/index.jsx
// (craft-category filter).
// HOW USED: array of { value, label } pairs mirroring the backend Product
// category enum; map over it to render dropdown/filter options.
// Product categories — must match the backend Product enum.
export const CATEGORIES = [
  { value: 'textiles', label: 'Textiles' },
  { value: 'pottery', label: 'Pottery' },
  { value: 'jewelry', label: 'Jewelry' },
  { value: 'woodwork', label: 'Woodwork' },
  { value: 'metalwork', label: 'Metalwork' },
  { value: 'painting', label: 'Painting' },
  { value: 'sculpture', label: 'Sculpture' },
  { value: 'embroidery', label: 'Embroidery' },
  { value: 'other', label: 'Other' },
];

// WHERE USED: ProductCard.jsx, ProductDetail.jsx, VerifyCertificate.jsx.
// HOW USED: 'pottery' -> 'Pottery'; falls back to the raw value (or '')
// when the value is unknown/empty.
// 'pottery' -> 'Pottery' (falls back to the raw value)
export const categoryLabel = (value) =>
  CATEGORIES.find((c) => c.value === value)?.label || value || '';
