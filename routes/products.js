const express = require('express');
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const pool = require('../config/db');
const { authenticate, requireAdmin } = require('../middleware/auth');
const { sanitizeString, isPositiveNumber, isNonNegativeInt, isValidImageUrl } = require('../utils/validators');

const router = express.Router();

const uploadDir = path.join(__dirname, '..', 'public', 'uploads');
fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase() || '.jpg';
    const safeExt = ['.jpg', '.jpeg', '.png', '.webp', '.gif'].includes(ext) ? ext : '.jpg';
    cb(null, `prod_${Date.now()}_${Math.round(Math.random() * 1e6)}${safeExt}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype && file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed.'));
    }
  }
});

function optionalUpload(req, res, next) {
  const ct = req.headers['content-type'] || '';
  if (ct.includes('multipart/form-data')) {
    return upload.single('image')(req, res, (err) => {
      if (err) return res.status(400).json({ error: err.message });
      next();
    });
  }
  next();
}

// GET /api/products
router.get('/', async (req, res) => {
  try {
    const search = sanitizeString(req.query.search || '', 120);
    const category = sanitizeString(req.query.category || '', 100);
    const featured = req.query.featured;
    const sort = req.query.sort || 'newest';

    const where = [];
    const params = [];

    if (search) {
      where.push('(p.name LIKE ? OR p.description LIKE ?)');
      params.push(`%${search}%`, `%${search}%`);
    }

    if (category && category !== 'all') {
      if (/^\d+$/.test(category)) {
        where.push('p.category_id = ?');
        params.push(Number(category));
      } else {
        where.push('c.slug = ?');
        params.push(category);
      }
    }

    if (featured === '1' || featured === 'true') {
      where.push('p.featured = 1');
    }

    const orderMap = {
      newest: 'p.created_at DESC, p.id DESC',
      price_asc: 'p.price ASC',
      price_desc: 'p.price DESC',
      name_asc: 'p.name ASC'
    };
    const orderBy = orderMap[sort] || orderMap.newest;

    const sql = `
      SELECT p.id, p.category_id, c.name AS category_name, c.slug AS category_slug,
             p.name, p.description, p.price, p.stock, p.image_url, p.featured,
             p.created_at, p.updated_at
      FROM products p
      LEFT JOIN categories c ON c.id = p.category_id
      ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
      ORDER BY ${orderBy}
    `;

    const [rows] = await pool.query(sql, params);
    res.json({ products: rows });
  } catch (err) {
    console.error('Get products error:', err);
    res.status(500).json({ error: 'Failed to load products.' });
  }
});

// GET /api/products/:id
router.get('/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid product ID.' });
    }

    const [rows] = await pool.query(
      `SELECT p.id, p.category_id, c.name AS category_name, c.slug AS category_slug,
              p.name, p.description, p.price, p.stock, p.image_url, p.featured,
              p.created_at, p.updated_at
       FROM products p
       LEFT JOIN categories c ON c.id = p.category_id
       WHERE p.id = ?`,
      [id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Product not found.' });
    }

    res.json({ product: rows[0] });
  } catch (err) {
    console.error('Get product error:', err);
    res.status(500).json({ error: 'Failed to load product.' });
  }
});

// POST /api/products (Admin)
router.post('/', authenticate, requireAdmin, optionalUpload, async (req, res) => {
  try {
    const name = sanitizeString(req.body.name, 160);
    const description = sanitizeString(req.body.description, 2000);
    const price = Number(req.body.price);
    const stock = Number(req.body.stock ?? 0);
    const categoryId = req.body.category_id ? Number(req.body.category_id) : null;
    const featured = req.body.featured === true || req.body.featured === 'true' || req.body.featured === '1' || req.body.featured === 1 ? 1 : 0;

    let imageUrl = sanitizeString(req.body.image_url, 500);
    if (req.file) {
      imageUrl = `/uploads/${req.file.filename}`;
    }
    if (!imageUrl) {
      imageUrl = '/images/placeholder.svg';
    }
    if (!isValidImageUrl(imageUrl)) {
      return res.status(400).json({ error: 'Image URL must start with http://, https://, or /.' });
    }

    if (categoryId !== null) {
      if (!Number.isInteger(categoryId) || categoryId <= 0) {
        return res.status(400).json({ error: 'Invalid category ID.' });
      }
      const [catRows] = await pool.query('SELECT id FROM categories WHERE id = ?', [categoryId]);
      if (catRows.length === 0) {
        return res.status(400).json({ error: 'Selected category does not exist.' });
      }
    }

    if (name.length < 2) {
      return res.status(400).json({ error: 'Product name must be at least 2 characters.' });
    }
    if (description.length < 5) {
      return res.status(400).json({ error: 'Product description must be at least 5 characters.' });
    }
    if (!isPositiveNumber(price)) {
      return res.status(400).json({ error: 'Price must be a positive number.' });
    }
    if (!isNonNegativeInt(stock)) {
      return res.status(400).json({ error: 'Stock must be a non-negative integer.' });
    }

    const [result] = await pool.query(
      `INSERT INTO products (category_id, name, description, price, stock, image_url, featured)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [categoryId, name, description, price.toFixed(2), stock, imageUrl, featured]
    );

    const [created] = await pool.query(
      `SELECT p.*, c.name AS category_name FROM products p
       LEFT JOIN categories c ON c.id = p.category_id WHERE p.id = ?`,
      [result.insertId]
    );

    res.status(201).json({ message: 'Product created.', product: created[0] });
  } catch (err) {
    console.error('Create product error:', err);
    res.status(500).json({ error: 'Failed to create product.' });
  }
});

// PUT /api/products/:id (Admin)
router.put('/:id', authenticate, requireAdmin, optionalUpload, async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid product ID.' });
    }

    const [existingRows] = await pool.query('SELECT * FROM products WHERE id = ?', [id]);
    if (existingRows.length === 0) {
      return res.status(404).json({ error: 'Product not found.' });
    }
    const existing = existingRows[0];

    const name = sanitizeString(req.body.name ?? existing.name, 160);
    const description = sanitizeString(req.body.description ?? existing.description, 2000);
    const price = Number(req.body.price ?? existing.price);
    const stock = Number(req.body.stock ?? existing.stock);
    const categoryId = req.body.category_id !== undefined
      ? (req.body.category_id ? Number(req.body.category_id) : null)
      : existing.category_id;
    const featured = req.body.featured !== undefined
      ? (req.body.featured === true || req.body.featured === 'true' || req.body.featured === '1' || req.body.featured === 1 ? 1 : 0)
      : existing.featured;

    let imageUrl = req.body.image_url !== undefined ? sanitizeString(req.body.image_url, 500) : existing.image_url;
    if (req.file) {
      imageUrl = `/uploads/${req.file.filename}`;
    }
    if (!imageUrl) {
      imageUrl = '/images/placeholder.svg';
    }
    if (!isValidImageUrl(imageUrl)) {
      return res.status(400).json({ error: 'Image URL must start with http://, https://, or /.' });
    }

    if (categoryId !== null) {
      if (!Number.isInteger(categoryId) || categoryId <= 0) {
        return res.status(400).json({ error: 'Invalid category ID.' });
      }
      const [catRows] = await pool.query('SELECT id FROM categories WHERE id = ?', [categoryId]);
      if (catRows.length === 0) {
        return res.status(400).json({ error: 'Selected category does not exist.' });
      }
    }

    if (name.length < 2) {
      return res.status(400).json({ error: 'Product name must be at least 2 characters.' });
    }
    if (description.length < 5) {
      return res.status(400).json({ error: 'Product description must be at least 5 characters.' });
    }
    if (!isPositiveNumber(price)) {
      return res.status(400).json({ error: 'Price must be a positive number.' });
    }
    if (!isNonNegativeInt(stock)) {
      return res.status(400).json({ error: 'Stock must be a non-negative integer.' });
    }

    await pool.query(
      `UPDATE products
       SET category_id = ?, name = ?, description = ?, price = ?, stock = ?, image_url = ?, featured = ?
       WHERE id = ?`,
      [categoryId, name, description, price.toFixed(2), stock, imageUrl, featured, id]
    );

    const [updated] = await pool.query(
      `SELECT p.*, c.name AS category_name FROM products p
       LEFT JOIN categories c ON c.id = p.category_id WHERE p.id = ?`,
      [id]
    );

    res.json({ message: 'Product updated.', product: updated[0] });
  } catch (err) {
    console.error('Update product error:', err);
    res.status(500).json({ error: 'Failed to update product.' });
  }
});

// PATCH /api/products/:id/stock (Admin)
router.patch('/:id/stock', authenticate, requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const stock = Number(req.body.stock);

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid product ID.' });
    }
    if (!isNonNegativeInt(stock)) {
      return res.status(400).json({ error: 'Stock must be a non-negative integer.' });
    }

    const [result] = await pool.query('UPDATE products SET stock = ? WHERE id = ?', [stock, id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Product not found.' });
    }

    res.json({ message: 'Stock updated.', id, stock });
  } catch (err) {
    console.error('Stock update error:', err);
    res.status(500).json({ error: 'Failed to update stock.' });
  }
});

// DELETE /api/products/:id (Admin)
router.delete('/:id', authenticate, requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid product ID.' });
    }

    const [result] = await pool.query('DELETE FROM products WHERE id = ?', [id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Product not found.' });
    }

    res.json({ message: 'Product deleted.' });
  } catch (err) {
    console.error('Delete product error:', err);
    res.status(500).json({ error: 'Failed to delete product.' });
  }
});

module.exports = router;
