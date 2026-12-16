const express = require('express');
const crypto = require('crypto');
const pool = require('../config/db');
const { authenticate } = require('../middleware/auth');
const { sanitizeString } = require('../utils/validators');

const router = express.Router();
const ALLOWED_PAYMENT_METHODS = ['Cash on Delivery', 'Card', 'Mobile Banking'];

function generateOrderNumber() {
  const now = new Date();
  const ymd = now.toISOString().slice(0, 10).replace(/-/g, '');
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `UC-${ymd}-${rand}`;
}

// POST /api/orders - Place order from user's cart
router.post('/', authenticate, async (req, res) => {
  const shippingName = sanitizeString(req.body.shipping_name, 120);
  const shippingPhone = sanitizeString(req.body.shipping_phone, 30);
  const shippingAddress = sanitizeString(req.body.shipping_address, 500);
  const notes = sanitizeString(req.body.notes, 255);
  const rawMethod = req.body.payment_method;
  const paymentMethod = rawMethod === undefined || rawMethod === ''
    ? 'Cash on Delivery'
    : rawMethod;

  if (!ALLOWED_PAYMENT_METHODS.includes(paymentMethod)) {
    return res.status(400).json({ error: 'Invalid payment method. Choose Cash on Delivery, Card, or Mobile Banking.' });
  }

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

    res.status(201).json({
      message: 'Order placed successfully!',
      order: {
        id: orderId,
        order_number: orderNumber,
        total_amount: totalAmount,
        status: 'Pending',
        payment_method: paymentMethod,
        payment_status: paymentStatus
      }
    });
  } catch (err) {
    await conn.rollback();
    console.error('Place order error:', err);
    res.status(500).json({ error: 'Failed to place order.' });
  } finally {
    conn.release();
  }
});

// GET /api/orders/my - Current customer's orders
router.get('/my', authenticate, async (req, res) => {
  try {
    const [orders] = await pool.query(
      `SELECT o.id, o.order_number, o.total_amount, o.status,
              o.shipping_name, o.shipping_phone, o.shipping_address, o.notes, o.created_at,
              p.payment_method, p.payment_status
       FROM orders o
       LEFT JOIN payments p ON p.order_id = o.id
       WHERE o.user_id = ?
       ORDER BY o.created_at DESC`,
      [req.user.id]
    );

    if (orders.length === 0) {
      return res.json({ orders: [] });
    }

    const orderIds = orders.map((o) => o.id);
    const [items] = await pool.query(
      `SELECT oi.id, oi.order_id, oi.product_id, oi.product_name, oi.unit_price, oi.quantity, oi.subtotal,
              pr.image_url
       FROM order_items oi
       LEFT JOIN products pr ON pr.id = oi.product_id
       WHERE oi.order_id IN (?)`,
      [orderIds]
    );

    const itemsByOrder = {};
    for (const item of items) {
      if (!itemsByOrder[item.order_id]) itemsByOrder[item.order_id] = [];
      itemsByOrder[item.order_id].push(item);
    }

    const enriched = orders.map((o) => ({
      ...o,
      items: itemsByOrder[o.id] || []
    }));

    res.json({ orders: enriched });
  } catch (err) {
    console.error('Get my orders error:', err);
    res.status(500).json({ error: 'Failed to load orders.' });
  }
});

// GET /api/orders/:id
router.get('/:id', authenticate, async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid order ID.' });
    }

    const [orders] = await pool.query(
      `SELECT o.*, p.payment_method, p.payment_status, u.email AS customer_email
       FROM orders o
       LEFT JOIN payments p ON p.order_id = o.id
       INNER JOIN users u ON u.id = o.user_id
       WHERE o.id = ?`,
      [id]
    );

    if (orders.length === 0) {
      return res.status(404).json({ error: 'Order not found.' });
    }

    const order = orders[0];
    if (order.user_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Not authorized to view this order.' });
    }

    const [items] = await pool.query(
      `SELECT oi.*, pr.image_url
       FROM order_items oi
       LEFT JOIN products pr ON pr.id = oi.product_id
       WHERE oi.order_id = ?`,
      [id]
    );

    res.json({ order: { ...order, items } });
  } catch (err) {
    console.error('Get order error:', err);
    res.status(500).json({ error: 'Failed to load order details.' });
  }
});

module.exports = router;
