/**
 * src/middleware/auth.js
 * JWT authentication middleware for protected routes.
 * Expects header: Authorization: Bearer <token>
 */
const jwt = require('jsonwebtoken');
const { AppError } = require('./errorHandler');

function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next(new AppError(401, 'Authentication required. Please log in.'));
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return next(new AppError(401, 'Authentication token missing.'));
  }

  const secret = process.env.JWT_SECRET;
  if (!secret) {
    return next(new Error('JWT_SECRET environment variable is not set.'));
  }

  try {
    const payload = jwt.verify(token, secret);
    req.user = {
      id: payload.userId,
      email: payload.email,
      name: payload.name,
    };
    return next();
  } catch (err) {
    return next(err); // Handled as 401 by errorHandler
  }
}

module.exports = { requireAuth };
