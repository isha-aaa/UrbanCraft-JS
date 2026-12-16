const express = require('express');
const pool = require('../config/db');
const { authenticate, requireAdmin } = require('../middleware/auth');

const router = express.Router();
router.use(authenticate, requireAdmin);

const ALLOWED_ORDER_STATUSES = ['Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled'];
const ALLOWED_PAYMENT_STATUSES = ['Pending', 'Paid', 'Failed', 'Refunded'];

// GET /api/admin/stats
router.get('/stats', async (req, res) => {
  try {
    const [[revRow]] = await pool.query(
      "SELECT COALESCE(SUM(CASE WHEN status != 'Cancelled' THEN total_amount ELSE 0 END), 0) AS total_revenue, COUNT(*) AS total_orders FROM orders"
    );
    const [[pendingRow]] = await pool.query(
      "SELECT COUNT(*) AS pending_orders FROM orders WHERE status = 'Pending'"
    );
    const [[custRow]] = await pool.query(
      "SELECT COUNT(*) AS total_customers FROM users WHERE role = 'customer'"
    );
    const [[prodRow]] = await pool.query(
      'SELECT COUNT(*) AS total_products, COALESCE(SUM(stock), 0) AS total_stock FROM products'
    );
    const [lowStock] = await pool.query(
      `SELECT p.id, p.name, p.stock, p.price, c.name AS category_name
       FROM products p
       LEFT JOIN categories c ON c.id = p.category_id
       WHERE p.stock <= 10
       ORDER BY p.stock ASC
       LIMIT 8`
    );
    const [recentOrders] = await pool.query(
      `SELECT o.id, o.order_number, o.total_amount, o.status, o.created_at,
              u.full_name AS customer_name, u.email AS customer_email,
              p.payment_method, p.payment_status
       FROM orders o
       INNER JOIN users u ON u.id = o.user_id
       LEFT JOIN payments p ON p.order_id = o.id
       ORDER BY o.created_at DESC
       LIMIT 8`
    );

    res.json({
      stats: {
        total_revenue: Number(revRow.total_revenue),
        total_orders: Number(revRow.total_orders),
        pending_orders: Number(pendingRow.pending_orders),
        total_customers: Number(custRow.total_customers),
        total_products: Number(prodRow.total_products),
        total_stock: Number(prodRow.total_stock)
      },
      low_stock: lowStock,
      recent_orders: recentOrders
    });
  } catch (err) {
    console.error('Admin stats error:', err);
    res.status(500).json({ error: 'Failed to load dashboard statistics.' });
  }
});

// GET /api/admin/customers
router.get('/customers', async (req, res) => {
  try {
    const [customers] = await pool.query(
      `SELECT u.id, u.full_name, u.email, u.phone, u.address, u.created_at,
              COUNT(o.id) AS order_count,
              COALESCE(SUM(CASE WHEN o.status != 'Cancelled' THEN o.total_amount ELSE 0 END), 0) AS total_spent
       FROM users u
       LEFT JOIN orders o ON o.user_id = u.id
       WHERE u.role = 'customer'
       GROUP BY u.id
       ORDER BY u.created_at DESC`
    );
    res.json({ customers });
  } catch (err) {
    console.error('Admin customers error:', err);
    res.status(500).json({ error: 'Failed to load customers.' });
  }
});

// GET /api/admin/orders
router.get('/orders', async (req, res) => {
  try {
    const status = req.query.status;
    const where = [];
    const params = [];

    if (status && ALLOWED_ORDER_STATUSES.includes(status)) {
      where.push('o.status = ?');
      params.push(status);
    }

    const [orders] = await pool.query(
      `SELECT o.id, o.order_number, o.user_id, o.total_amount, o.status,
              o.shipping_name, o.shipping_phone, o.shipping_address, o.notes, o.created_at,
              u.full_name AS customer_name, u.email AS customer_email,
              p.payment_method, p.payment_status
       FROM orders o
       INNER JOIN users u ON u.id = o.user_id
       LEFT JOIN payments p ON p.order_id = o.id
       ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
       ORDER BY o.created_at DESC`,
      params
    );

    if (orders.length === 0) {
      return res.json({ orders: [] });
    }

    const orderIds = orders.map((o) => o.id);
    const [items] = await pool.query(
      'SELECT * FROM order_items WHERE order_id IN (?)',
      [orderIds]
    );

    const itemsByOrder = {};
    for (const item of items) {
      if (!itemsByOrder[item.order_id]) itemsByOrder[item.order_id] = [];
      itemsByOrder[item.order_id].push(item);
    }

    res.json({
      orders: orders.map((o) => ({ ...o, items: itemsByOrder[o.id] || [] }))
    });
  } catch (err) {
    console.error('Admin orders error:', err);
    res.status(500).json({ error: 'Failed to load orders.' });
  }
});

// PATCH /api/admin/orders/:id/status
router.patch('/orders/:id/status', async (req, res) => {
  const id = Number(req.params.id);
  const status = req.body.status;
  const paymentStatus = req.body.payment_status;

  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Invalid order ID.' });
  }
  if (status && !ALLOWED_ORDER_STATUSES.includes(status)) {
    return res.status(400).json({ error: 'Invalid order status.' });
  }
  if (paymentStatus && !ALLOWED_PAYMENT_STATUSES.includes(paymentStatus)) {
    return res.status(400).json({ error: 'Invalid payment status.' });
  }
  if (!status && !paymentStatus) {
    return res.status(400).json({ error: 'Provide status or payment_status to update.' });
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [orders] = await conn.query('SELECT id, status FROM orders WHERE id = ? FOR UPDATE', [id]);
    if (orders.length === 0) {
      await conn.rollback();
      return res.status(404).json({ error: 'Order not found.' });
    }

    const currentStatus = orders[0].status;

    if (status) {
      if (currentStatus === 'Cancelled' && status !== 'Cancelled') {
        await conn.rollback();
        return res.status(400).json({ error: 'Cannot reactivate a cancelled order.' });
      }
      await conn.query('UPDATE orders SET status = ? WHERE id = ?', [status, id]);

      // Restore stock if order transitions to Cancelled
      if (status === 'Cancelled' && currentStatus !== 'Cancelled') {
        const [items] = await conn.query(
          'SELECT product_id, quantity FROM order_items WHERE order_id = ? AND product_id IS NOT NULL',
          [id]
        );
        for (const item of items) {
          await conn.query('UPDATE products SET stock = stock + ? WHERE id = ?', [item.quantity, item.product_id]);
        }
      }
    }

    if (paymentStatus) {
      const paidAt = paymentStatus === 'Paid' ? new Date() : null;
      await conn.query(
        'UPDATE payments SET payment_status = ?, paid_at = COALESCE(?, paid_at) WHERE order_id = ?',
        [paymentStatus, paidAt, id]
      );
    }

    await conn.commit();
    res.json({ message: 'Order updated successfully.' });
  } catch (err) {
    await conn.rollback();
    console.error('Update order status error:', err);
    res.status(500).json({ error: 'Failed to update order status.' });
  } finally {
    conn.release();
  }
});

module.exports = router;
