import { validationResult } from 'express-validator';

// WHERE USED: every route that chains express-validator rules before its
// handler — artisanApplications.js, admin.js, auth.js, artisans.js,
// certificates.js, cart.js, craftStories.js, orders.js, payments.js,
// donations.js, products.js, reviews.js, giTags.js, workshops.js, wishlist.js.
// HOW USED: runs validationResult(req); passes 400 JSON errors to the client
// or calls next() when the chain is clean.
const validate = (req, res, next) => {
  const errors = validationResult(req);

  if (errors.isEmpty()) {
    return next();
  }

  res.status(400).json({
    success: false,
    message: 'Validation failed',
    errors: errors.array()
  });
};

export default validate;
