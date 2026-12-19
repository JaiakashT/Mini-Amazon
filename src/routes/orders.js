/**
 * src/routes/orders.js
 * Protected order placement (transactional) and order history endpoints.
 *
 *   POST /api/orders  - Checkout current cart inside a MySQL transaction
 *   GET  /api/orders  - List authenticated user's past orders with items
 */
const express = require('express');
const pool = require('../config/db');
const { requireAuth } = require('../middleware/auth');
const { AppError, asyncHandler } = require('../middleware/errorHandler');

const router = express.Router();

// All order routes require authentication
router.use(requireAuth);

// POST /api/orders
router.post(
  '/',
  asyncHandler(async (req, res) => {
    const connection = await pool.getConnection();

    try {
      await connection.beginTransaction();

      // 1. Read user's cart items and lock product rows with FOR UPDATE
      //    so two concurrent checkouts cannot oversell the last unit.
      const [cartItems] = await connection.execute(
        `SELECT
           ci.product_id,
           ci.quantity,
           p.name,
           p.price,
           p.stock
         FROM cart_items ci
         JOIN products p ON p.id = ci.product_id
         WHERE ci.user_id = ?
         FOR UPDATE`,
        [req.user.id]
      );

      if (cartItems.length === 0) {
        throw new AppError(400, 'Your cart is empty.');
      }

      // 2. Verify stock for every item and calculate authoritative total on the server
      let totalAmount = 0;
      for (const item of cartItems) {
        if (item.stock < item.quantity) {
          throw new AppError(
            400,
            `Insufficient stock for "${item.name}". Available: ${item.stock}, requested: ${item.quantity}.`
          );
        }
        totalAmount += Number(item.price) * item.quantity;
      }
      totalAmount = Number(totalAmount.toFixed(2));

      // 3. Create order record
      const [orderResult] = await connection.execute(
        'INSERT INTO orders (user_id, total_amount, status) VALUES (?, ?, ?)',
        [req.user.id, totalAmount, 'placed']
      );
      const orderId = orderResult.insertId;

      // 4. Insert order_items snapshot and decrement product stock
      for (const item of cartItems) {
        await connection.execute(
          `INSERT INTO order_items (order_id, product_id, quantity, price_at_order)
           VALUES (?, ?, ?, ?)`,
          [orderId, item.product_id, item.quantity, item.price]
        );

        await connection.execute(
          'UPDATE products SET stock = stock - ? WHERE id = ?',
          [item.quantity, item.product_id]
        );
      }

      // 5. Clear user's cart
      await connection.execute('DELETE FROM cart_items WHERE user_id = ?', [
        req.user.id,
      ]);

      await connection.commit();

      res.status(201).json({
        message: 'Order placed successfully!',
        order: {
          id: orderId,
          total_amount: totalAmount,
          status: 'placed',
          items: cartItems.map((item) => ({
            product_id: item.product_id,
            name: item.name,
            quantity: item.quantity,
            price_at_order: Number(item.price),
          })),
        },
      });
    } catch (err) {
      await connection.rollback();
      throw err;
    } finally {
      connection.release();
    }
  })
);

// GET /api/orders
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const [orders] = await pool.execute(
      `SELECT id, total_amount, status, created_at
       FROM orders
       WHERE user_id = ?
       ORDER BY created_at DESC, id DESC`,
      [req.user.id]
    );

    if (orders.length === 0) {
      return res.json({ orders: [] });
    }

    const orderIds = orders.map((o) => o.id);
    const placeholders = orderIds.map(() => '?').join(',');

    const [items] = await pool.execute(
      `SELECT
         oi.order_id,
         oi.product_id,
         oi.quantity,
         oi.price_at_order,
         p.name,
         p.image_url
       FROM order_items oi
       JOIN products p ON p.id = oi.product_id
       WHERE oi.order_id IN (${placeholders})
       ORDER BY oi.id ASC`,
      orderIds
    );

    // Group items under their parent order
    const itemsByOrder = new Map();
    for (const item of items) {
      if (!itemsByOrder.has(item.order_id)) {
        itemsByOrder.set(item.order_id, []);
      }
      itemsByOrder.get(item.order_id).push({
        product_id: item.product_id,
        name: item.name,
        image_url: item.image_url,
        quantity: item.quantity,
        price_at_order: Number(item.price_at_order),
      });
    }

    const result = orders.map((order) => ({
      ...order,
      total_amount: Number(order.total_amount),
      items: itemsByOrder.get(order.id) || [],
    }));

    res.json({ orders: result });
  })
);

module.exports = router;
