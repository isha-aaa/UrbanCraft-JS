const express = require('express');
const pool = require('../config/db');
const { authenticate } = require('../middleware/auth');
const { sanitizeString } = require('../utils/validators');

const router = express.Router();
const ALLOWED_PAYMENT_METHODS = ['Cash on Delivery', 'Card', 'Mobile Banking'];

function generateOrderNumber() {
  const now = new Date();
  const ymd = now.toISOString().slice(0, 10).replace(/-/g, '');
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `UC-${ymd}-${rand}`;
}

// POST /api/orders - Place order from user's cart
router.post('/', authenticate, async (req, res) => {
  const shippingName = sanitizeString(req.body.shipping_name, 120);
  const shippingPhone = sanitizeString(req.body.shipping_phone, 30);
  const shippingAddress = sanitizeString(req.body.shipping_address, 500);
  const notes = sanitizeString(req.body.notes, 255);
  const paymentMethod = ALLOWED_PAYMENT_METHODS.includes(req.body.payment_method)
    ? req.body.payment_method
    : 'Cash on Delivery';

  if (shippingName.length < 2) {
    return res.status(400).json({ error: 'Shipping full name is required.' });
  }
  if (shippingPhone.length < 6) {
    return res.status(400).json({ error: 'A valid phone number is required.' });
  }
  if (shippingAddress.length < 8) {
    return res.status(400).json({ error: 'Complete shipping address is required.' });
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [cartRows] = await conn.query('SELECT id FROM carts WHERE user_id = ?', [req.user.id]);
    if (cartRows.length === 0) {
      await conn.rollback();
      return res.status(400).json({ error: 'Your shopping cart is empty.' });
    }
    const cartId = cartRows[0].id;

    const [cartItems] = await conn.query(
      `SELECT ci.id, ci.product_id, ci.quantity, p.name, p.price, p.stock
       FROM cart_items ci
       INNER JOIN products p ON p.id = ci.product_id
       WHERE ci.cart_id = ?
       FOR UPDATE`,
      [cartId]
    );

    if (cartItems.length === 0) {
      await conn.rollback();
      return res.status(400).json({ error: 'Your shopping cart is empty.' });
    }

    let totalAmount = 0;
    for (const item of cartItems) {
      if (item.quantity > item.stock) {
        await conn.rollback();
        return res.status(400).json({
          error: `Insufficient stock for "${item.name}". Available: ${item.stock}.`
        });
      }
      totalAmount += Number(item.price) * Number(item.quantity);
    }
    totalAmount = Number(totalAmount.toFixed(2));

    const orderNumber = generateOrderNumber();
    const [orderResult] = await conn.query(
      `INSERT INTO orders (user_id, order_number, total_amount, status, shipping_name, shipping_phone, shipping_address, notes)
       VALUES (?, ?, ?, 'Pending', ?, ?, ?, ?)`,
      [req.user.id, orderNumber, totalAmount, shippingName, shippingPhone, shippingAddress, notes]
    );
    const orderId = orderResult.insertId;

    for (const item of cartItems) {
      const subtotal = Number((Number(item.price) * Number(item.quantity)).toFixed(2));
      await conn.query(
        `INSERT INTO order_items (order_id, product_id, product_name, unit_price, quantity, subtotal)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [orderId, item.product_id, item.name, item.price, item.quantity, subtotal]
      );
      await conn.query(
        'UPDATE products SET stock = stock - ? WHERE id = ?',
        [item.quantity, item.product_id]
      );
    }

    // Record payment method and status (no external payment gateway)
    const paymentStatus = paymentMethod === 'Cash on Delivery' ? 'Pending' : 'Paid';
    const paidAt = paymentStatus === 'Paid' ? new Date() : null;

    await conn.query(
      `INSERT INTO payments (order_id, payment_method, payment_status, amount, paid_at)
       VALUES (?, ?, ?, ?, ?)`,
      [orderId, paymentMethod, paymentStatus, totalAmount, paidAt]
    );

    // Clear cart
    await conn.query('DELETE FROM cart_items WHERE cart_id = ?', [cartId]);

    await conn.commit();
