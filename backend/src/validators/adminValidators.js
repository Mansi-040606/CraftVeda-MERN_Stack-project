import { query } from 'express-validator';

// WHERE USED: GET /api/admin/stats/timeseries — ?months=N chart range
// (admin.js getTimeSeries, protect + adminOnly + validate).
// HOW USED: query chain — optional months integer clamped to 1..24 (default 6
// lives in the handler), coerced with toInt().
export const timeSeriesValidators = [
  query('months')
    .optional()
    .isInt({ min: 1, max: 24 }).withMessage('Months must be an integer between 1 and 24')
    .toInt()
];
