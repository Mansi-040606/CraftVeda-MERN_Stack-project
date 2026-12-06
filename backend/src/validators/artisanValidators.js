import { query } from 'express-validator';

// HOW USED: allowed orderStatus values for the artisan orders query chain.
const ORDER_STATUSES = ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'];

// WHERE USED: GET /api/artisans/me/orders — paginated list of orders that
// contain this artisan's products (artisans.js getMyOrders).
// HOW USED: query chain run by `validate` — page/limit bounds and an optional
// orderStatus filter from the allowed list.
export const myOrdersQueryValidators = [
  query('page')
    .optional()
    .isInt({ min: 1 }).withMessage('Page must be an integer of at least 1')
    .toInt(),
  query('limit')
    .optional()
    .isInt({ min: 1, max: 50 }).withMessage('Limit must be an integer between 1 and 50')
    .toInt(),
  query('orderStatus')
    .optional()
    .isIn(ORDER_STATUSES).withMessage(`Order status must be one of: ${ORDER_STATUSES.join(', ')}`)
];
