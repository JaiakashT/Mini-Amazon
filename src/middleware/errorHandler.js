/**
 * src/middleware/errorHandler.js
 * Custom AppError class and centralized Express error-handling middleware.
 */

class AppError extends Error {
  constructor(statusCode, message) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = true;
  }
}

/**
 * Wrap async route handlers so rejected promises forward cleanly to next(err).
 */
const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

/**
 * 404 handler for unknown /api/* routes.
 */
const notFoundHandler = (req, res, next) => {
  next(new AppError(404, `Route not found: ${req.method} ${req.originalUrl}`));
};

/**
 * Centralized error handler (must have 4 parameters in Express).
 */
const errorHandler = (err, req, res, next) => {
  // Handle common MySQL errors with friendly HTTP codes
  let statusCode = err.statusCode || 500;
  let message = err.isOperational ? err.message : 'Internal server error';

  if (err.code === 'ER_DUP_ENTRY') {
    statusCode = 409;
    message = 'A record with this value already exists.';
  } else if (err.code === 'ER_NO_REFERENCED_ROW_2') {
    statusCode = 400;
    message = 'Referenced resource does not exist.';
  } else if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
    statusCode = 401;
    message = 'Invalid or expired authentication token.';
  } else if (statusCode >= 500) {
    // Log unexpected server errors for debugging, never leak stack traces to clients
    console.error('[Server Error]', err);
  }

  res.status(statusCode).json({
    error: message,
  });
};

module.exports = { AppError, asyncHandler, notFoundHandler, errorHandler };
