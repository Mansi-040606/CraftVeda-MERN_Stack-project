// WHERE USED: wrapped around nearly every async route handler across
// backend/src/routes and backend/src/controllers, and inside middleware/auth.js.
// HOW USED: HOF that catches rejected promises from async handlers and
// forwards them to Express via next(err) → errorHandler.
const catchAsync = (fn) => {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};

export default catchAsync;
