import ApiError from '../utils/ApiError.js';
import { redactMailerSecrets } from '../utils/mailer.js';

// WHERE USED: src/app.js — registered as the Express error-handling middleware.
// HOW USED: maps Mongoose CastError/duplicate-key/ValidationError to ApiError,
// hides unexpected error text in production (logs it server-side with mailer
// secrets redacted), and responds with a consistent JSON error body.
const errorHandler = (err, req, res, _next) => {
  let error = { ...err };
  error.message = err.message;

  if (err.name === 'CastError') {
    error = new ApiError(404, 'Resource not found');
  }

  if (err.code === 11000) {
    const field = Object.keys(err.keyValue)[0];
    error = new ApiError(400, `${field} already exists`);
  }

  if (err.name === 'ValidationError') {
    const messages = Object.values(err.errors).map(val => val.message);
    error = new ApiError(400, messages.join('. '));
  }

  // HOW USED: only intentional ApiError messages reach clients; anything else
  // is logged server-side (secrets redacted) and replaced with a generic 500.
  const isApiError = err instanceof ApiError || error instanceof ApiError;
  const isProduction = process.env.NODE_ENV === 'production';

  if (isProduction && !isApiError) {
    console.error(
      `[error] ${req.method} ${req.originalUrl} — ${err.name || 'Error'}: ${redactMailerSecrets(err.message)}`
    );
    error = new ApiError(error.statusCode || 500, 'Server Error');
  } else if (!isProduction && !isApiError) {
    // HOW USED: development keeps the stack in the server console and local
    // response for debugging — the frontend never renders it.
    console.error(`[error] ${req.method} ${req.originalUrl} —`, err.stack || err.message);
  }

  res.status(error.statusCode || 500).json({
    success: false,
    message: error.message || 'Server Error',
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
  });
};

export default errorHandler;
