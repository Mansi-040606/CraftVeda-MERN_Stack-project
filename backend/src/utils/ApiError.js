// WHERE USED: thrown throughout routes/, controllers/, middleware/auth.js and
// middleware/errorHandler.js whenever a deliberate client-facing error occurs.
// HOW USED: Error subclass carrying an HTTP statusCode + operational flag;
// errorHandler.js reads statusCode to build the JSON error response.
class ApiError extends Error {
  constructor(statusCode, message, isOperational = true) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = isOperational;
    Error.captureStackTrace(this, this.constructor);
  }
}

export default ApiError;
