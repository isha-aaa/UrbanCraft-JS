const express = require('express');
const pool = require('../config/db');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

async function getOrCreateCartId(userId) {
  const [rows] = await pool.query('SELECT id FROM carts WHERE user_id = ?', [userId]);
  if (rows.length > 0) return rows[0].id;
  const [result] = await pool.query('INSERT INTO carts (user_id) VALUES (?)', [userId]);
  return result.insertId;
}

async function fetchCartPayload(userId) {
  const cartId = await getOrCreateCartId(userId);
  const [items] = await pool.query(
    `SELECT ci.id, ci.product_id, ci.quantity,
            p.name, p.price, p.stock, p.image_url, c.name AS category_name,
            ROUND(p.price * ci.quantity, 2) AS subtotal
     FROM cart_items ci
     INNER JOIN products p ON p.id = ci.product_id
     LEFT JOIN categories c ON c.id = p.category_id
     WHERE ci.cart_id = ?
     ORDER BY ci.created_at DESC`,
    [cartId]
  );

  let totalAmount = 0;
  let totalItems = 0;
  for (const item of items) {
    totalAmount += Number(item.subtotal);
    totalItems += Number(item.quantity);
  }

  return {
    cart_id: cartId,
    items,
    total_items: totalItems,
    total_amount: Number(totalAmount.toFixed(2))
  };
}

// GET /api/cart
router.get('/', authenticate, async (req, res) => {
  try {
    const cart = await fetchCartPayload(req.user.id);
    res.json(cart);
  } catch (err) {
    console.error('Get cart error:', err);
    res.status(500).json({ error: 'Failed to load cart.' });
  }
});

// POST /api/cart/items
router.post('/items', authenticate, async (req, res) => {
  try {
    const productId = Number(req.body.product_id);
    const quantity = Number(req.body.quantity ?? 1);

    if (!Number.isInteger(productId) || productId <= 0) {
      return res.status(400).json({ error: 'Invalid product ID.' });
    }
    if (!Number.isInteger(quantity) || quantity <= 0) {
      return res.status(400).json({ error: 'Quantity must be at least 1.' });
    }

    const [prodRows] = await pool.query('SELECT id, name, stock FROM products WHERE id = ?', [productId]);
    if (prodRows.length === 0) {
      return res.status(404).json({ error: 'Product not found.' });
    }
    const product = prodRows[0];

    const cartId = await getOrCreateCartId(req.user.id);
    const [existing] = await pool.query(
      'SELECT id, quantity FROM cart_items WHERE cart_id = ? AND product_id = ?',
      [cartId, productId]
    );

    const desiredQty = existing.length > 0 ? existing[0].quantity + quantity : quantity;
    if (desiredQty > product.stock) {
      return res.status(400).json({
        error: product.stock === 0
          ? `${product.name} is currently out of stock.`
          : `Only ${product.stock} unit(s) of ${product.name} available in stock.`
      });
    }

    if (existing.length > 0) {
      await pool.query('UPDATE cart_items SET quantity = ? WHERE id = ?', [desiredQty, existing[0].id]);
    } else {
      await pool.query(
        'INSERT INTO cart_items (cart_id, product_id, quantity) VALUES (?, ?, ?)',
        [cartId, productId, quantity]
      );
    }

    const cart = await fetchCartPayload(req.user.id);
    res.status(201).json({ message: 'Added to cart.', ...cart });
  } catch (err) {
    console.error('Add to cart error:', err);
    res.status(500).json({ error: 'Failed to add item to cart.' });
  }
});

// PUT /api/cart/items/:itemId
router.put('/items/:itemId', authenticate, async (req, res) => {
  try {
    const itemId = Number(req.params.itemId);
    const quantity = Number(req.body.quantity);

    if (!Number.isInteger(itemId) || itemId <= 0) {
      return res.status(400).json({ error: 'Invalid cart item ID.' });
    }
    if (!Number.isInteger(quantity)) {
      return res.status(400).json({ error: 'Quantity must be an integer.' });
    }

    const cartId = await getOrCreateCartId(req.user.id);
    const [rows] = await pool.query(
      `SELECT ci.id, p.name, p.stock
       FROM cart_items ci
       INNER JOIN products p ON p.id = ci.product_id
       WHERE ci.id = ? AND ci.cart_id = ?`,
      [itemId, cartId]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Cart item not found.' });
    }

    if (quantity <= 0) {
      await pool.query('DELETE FROM cart_items WHERE id = ?', [itemId]);
    } else {
      if (quantity > rows[0].stock) {
        return res.status(400).json({
          error: `Only ${rows[0].stock} unit(s) of ${rows[0].name} available in stock.`
        });
      }
      await pool.query('UPDATE cart_items SET quantity = ? WHERE id = ?', [quantity, itemId]);
    }

    const cart = await fetchCartPayload(req.user.id);
    res.json({ message: 'Cart updated.', ...cart });
  } catch (err) {
    console.error('Update cart item error:', err);
    res.status(500).json({ error: 'Failed to update cart item.' });
  }
});

// DELETE /api/cart/items/:itemId
router.delete('/items/:itemId', authenticate, async (req, res) => {
  try {
    const itemId = Number(req.params.itemId);
    if (!Number.isInteger(itemId) || itemId <= 0) {
      return res.status(400).json({ error: 'Invalid cart item ID.' });
    }

    const cartId = await getOrCreateCartId(req.user.id);
    const [result] = await pool.query('DELETE FROM cart_items WHERE id = ? AND cart_id = ?', [itemId, cartId]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Cart item not found.' });
    }

    const cart = await fetchCartPayload(req.user.id);
    res.json({ message: 'Item removed.', ...cart });
  } catch (err) {
    console.error('Remove cart item error:', err);
    res.status(500).json({ error: 'Failed to remove cart item.' });
  }
});

// DELETE /api/cart
router.delete('/', authenticate, async (req, res) => {
  try {
    const cartId = await getOrCreateCartId(req.user.id);
    await pool.query('DELETE FROM cart_items WHERE cart_id = ?', [cartId]);
    const cart = await fetchCartPayload(req.user.id);
    res.json({ message: 'Cart cleared.', ...cart });
  } catch (err) {
    console.error('Clear cart error:', err);
    res.status(500).json({ error: 'Failed to clear cart.' });
  }
});

module.exports = router;
