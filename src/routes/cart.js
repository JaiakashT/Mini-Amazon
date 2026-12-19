/**
 * src/routes/cart.js
 * Protected shopping cart endpoints backed by MySQL `cart_items`.
 *
 *   GET    /api/cart             - Fetch user's cart with product info & totals
 *   POST   /api/cart             - Add a product (or increment quantity)
 *   PUT    /api/cart/:productId  - Set item quantity (<= 0 removes item)
 *   DELETE /api/cart/:productId  - Remove an item from the cart
 *   POST   /api/cart/merge       - Merge guest localStorage cart into DB cart at login
 */
const express = require('express');
const pool = require('../config/db');
const { requireAuth } = require('../middleware/auth');
const { AppError, asyncHandler } = require('../middleware/errorHandler');

const router = express.Router();

// All cart routes require a valid JWT
router.use(requireAuth);

async function getUserCart(userId) {
  const [items] = await pool.execute(
    `SELECT
       ci.product_id,
       ci.quantity,
       p.name,
       p.price,
       p.category,
       p.image_url,
       p.stock,
       ROUND(p.price * ci.quantity, 2) AS subtotal
     FROM cart_items ci
     JOIN products p ON p.id = ci.product_id
     WHERE ci.user_id = ?
     ORDER BY ci.created_at ASC`,
    [userId]
  );

  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const total = Number(
    items.reduce((sum, item) => sum + Number(item.price) * item.quantity, 0).toFixed(2)
  );

  return { items, itemCount, total };
}

// GET /api/cart
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const cart = await getUserCart(req.user.id);
    res.json(cart);
  })
);

// POST /api/cart  { productId, quantity }
router.post(
  '/',
  asyncHandler(async (req, res) => {
    const productId = Number(req.body.productId);
    const quantity = req.body.quantity === undefined ? 1 : Number(req.body.quantity);

    if (!Number.isInteger(productId) || productId <= 0) {
      throw new AppError(400, 'A valid productId is required.');
    }
    if (!Number.isInteger(quantity) || quantity <= 0) {
      throw new AppError(400, 'Quantity must be a positive integer.');
    }

    // Verify product exists and check stock
    const [products] = await pool.execute(
      'SELECT id, name, stock FROM products WHERE id = ? LIMIT 1',
      [productId]
    );
    if (products.length === 0) {
      throw new AppError(404, 'Product not found.');
    }
    const product = products[0];

    const [existing] = await pool.execute(
      'SELECT quantity FROM cart_items WHERE user_id = ? AND product_id = ? LIMIT 1',
      [req.user.id, productId]
    );

    const newQuantity = (existing.length > 0 ? existing[0].quantity : 0) + quantity;
    if (newQuantity > product.stock) {
      throw new AppError(
        400,
        `Only ${product.stock} unit(s) of "${product.name}" available in stock.`
      );
    }

    await pool.execute(
      `INSERT INTO cart_items (user_id, product_id, quantity)
       VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE quantity = ?`,
      [req.user.id, productId, newQuantity, newQuantity]
    );

    const cart = await getUserCart(req.user.id);
    res.status(201).json({ message: 'Item added to cart.', ...cart });
  })
);

// POST /api/cart/merge  { items: [{ productId, quantity }, ...] }
router.post(
  '/merge',
  asyncHandler(async (req, res) => {
    const incoming = Array.isArray(req.body.items) ? req.body.items : [];

    for (const rawItem of incoming) {
      const productId = Number(rawItem.productId);
      const quantity = Number(rawItem.quantity);

      if (!Number.isInteger(productId) || productId <= 0) continue;
      if (!Number.isInteger(quantity) || quantity <= 0) continue;

      const [products] = await pool.execute(
        'SELECT id, stock FROM products WHERE id = ? LIMIT 1',
        [productId]
      );
      if (products.length === 0 || products[0].stock <= 0) continue;

      const [existing] = await pool.execute(
        'SELECT quantity FROM cart_items WHERE user_id = ? AND product_id = ? LIMIT 1',
        [req.user.id, productId]
      );

      // Clamp merged quantity to available stock so merge never fails on one popular item
      const desired = (existing.length > 0 ? existing[0].quantity : 0) + quantity;
      const clamped = Math.min(desired, products[0].stock);

      await pool.execute(
        `INSERT INTO cart_items (user_id, product_id, quantity)
         VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE quantity = ?`,
        [req.user.id, productId, clamped, clamped]
      );
    }

    const cart = await getUserCart(req.user.id);
    res.json({ message: 'Cart merged successfully.', ...cart });
  })
);

// PUT /api/cart/:productId  { quantity }
router.put(
  '/:productId',
  asyncHandler(async (req, res) => {
    const productId = Number(req.params.productId);
    const quantity = Number(req.body.quantity);

    if (!Number.isInteger(productId) || productId <= 0) {
      throw new AppError(400, 'Invalid productId.');
    }
    if (!Number.isInteger(quantity)) {
      throw new AppError(400, 'Quantity must be an integer.');
    }

    if (quantity <= 0) {
      await pool.execute(
        'DELETE FROM cart_items WHERE user_id = ? AND product_id = ?',
        [req.user.id, productId]
      );
      const cart = await getUserCart(req.user.id);
      return res.json({ message: 'Item removed from cart.', ...cart });
    }

    const [products] = await pool.execute(
      'SELECT id, name, stock FROM products WHERE id = ? LIMIT 1',
      [productId]
    );
    if (products.length === 0) {
      throw new AppError(404, 'Product not found.');
    }
    if (quantity > products[0].stock) {
      throw new AppError(
        400,
        `Only ${products[0].stock} unit(s) of "${products[0].name}" available in stock.`
      );
    }

    const [result] = await pool.execute(
      'UPDATE cart_items SET quantity = ? WHERE user_id = ? AND product_id = ?',
      [quantity, req.user.id, productId]
    );

    if (result.affectedRows === 0) {
      throw new AppError(404, 'Item is not in your cart.');
    }

    const cart = await getUserCart(req.user.id);
    res.json({ message: 'Cart updated.', ...cart });
  })
);

// DELETE /api/cart/:productId
router.delete(
  '/:productId',
  asyncHandler(async (req, res) => {
    const productId = Number(req.params.productId);
    if (!Number.isInteger(productId) || productId <= 0) {
      throw new AppError(400, 'Invalid productId.');
    }

    await pool.execute(
      'DELETE FROM cart_items WHERE user_id = ? AND product_id = ?',
      [req.user.id, productId]
    );

    const cart = await getUserCart(req.user.id);
    res.json({ message: 'Item removed from cart.', ...cart });
  })
);

module.exports = router;
