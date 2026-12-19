/**
 * src/app.js
 * Configures and exports the Express application.
 * Does NOT call app.listen() so it can run safely as a Vercel serverless function.
 */
const path = require('path');
const express = require('express');
const cors = require('cors');

const productsRouter = require('./routes/products');
const authRouter = require('./routes/auth');
const cartRouter = require('./routes/cart');
const ordersRouter = require('./routes/orders');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');

const app = express();

// Core middleware
app.use(cors());
app.use(express.json({ limit: '1mb' }));

// Health check endpoint (handy for verifying deployment)
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// API routes
app.use('/api/products', productsRouter);
app.use('/api/auth', authRouter);
app.use('/api/cart', cartRouter);
app.use('/api/orders', ordersRouter);

// Return JSON 404 for unknown API routes
app.use('/api', notFoundHandler);

// Serve static frontend files when running locally via `node server.js`
// (On Vercel, files in /public are served directly by Vercel's CDN.)
const publicDir = path.join(__dirname, '..', 'public');
app.use(express.static(publicDir));

// Centralized error handler
app.use(errorHandler);

module.exports = app;
