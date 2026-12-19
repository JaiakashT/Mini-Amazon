/**
 * src/routes/products.js
 * Public product catalog endpoints.
 *
 *   GET /api/products              - List products (supports ?q= and ?category=)
 *   GET /api/products/categories   - List distinct product categories
 *   GET /api/products/:id          - Single product details for modal
 */
const express = require('express');
const pool = require('../config/db');
const { AppError, asyncHandler } = require('../middleware/errorHandler');

const router = express.Router();

// GET /api/products/categories
router.get(
  '/categories',
  asyncHandler(async (req, res) => {
    const [rows] = await pool.execute(
      'SELECT DISTINCT category FROM products ORDER BY category ASC'
    );
    res.json({ categories: rows.map((r) => r.category) });
  })
);

// GET /api/products?q=keyword&category=Electronics
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { q, category } = req.query;
    const conditions = [];
    const params = [];

    if (q && q.trim()) {
      const searchPattern = `%${q.trim()}%`;
      conditions.push('(name LIKE ? OR description LIKE ?)');
      params.push(searchPattern, searchPattern);
    }

    if (category && category.trim() && category.trim().toLowerCase() !== 'all') {
      conditions.push('category = ?');
      params.push(category.trim());
    }

    let sql =
      'SELECT id, name, description, price, category, image_url, stock FROM products';
    if (conditions.length > 0) {
      sql += ` WHERE ${conditions.join(' AND ')}`;
    }
    sql += ' ORDER BY id ASC';

    const [products] = await pool.execute(sql, params);
    res.json({ products });
  })
);

// GET /api/products/:id
router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const productId = Number(req.params.id);
    if (!Number.isInteger(productId) || productId <= 0) {
      throw new AppError(400, 'Invalid product ID.');
    }

    const [rows] = await pool.execute(
      'SELECT id, name, description, price, category, image_url, stock FROM products WHERE id = ? LIMIT 1',
      [productId]
    );

    if (rows.length === 0) {
      throw new AppError(404, 'Product not found.');
    }

    res.json({ product: rows[0] });
  })
);

module.exports = router;
