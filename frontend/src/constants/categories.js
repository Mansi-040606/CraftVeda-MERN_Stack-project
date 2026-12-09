// WHERE USED: Home/Donate pages (CATEGORIES); ProductCard, ProductDetail,
// VerifyCertificate, Admin and artisan forms (categoryLabel).
// HOW USED: shared craft labels for curated experiences and known categories.
// Product forms and the public catalogue load managed categories from the API.

// WHERE USED: pages/Products/index.jsx (category filter), pages/Donate/index.jsx
// (craft-category filter).
// HOW USED: array of { value, label } pairs for curated craft experiences.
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
