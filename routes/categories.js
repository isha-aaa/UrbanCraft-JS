const express = require('express');
const pool = require('../config/db');
const { authenticate, requireAdmin } = require('../middleware/auth');
const { sanitizeString, toSlug } = require('../utils/validators');

const router = express.Router();

// GET /api/categories
router.get('/', async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT c.id, c.name, c.slug, c.description, c.created_at,
             COUNT(p.id) AS product_count
      FROM categories c
      LEFT JOIN products p ON p.category_id = c.id
      GROUP BY c.id
      ORDER BY c.name ASC
    `);
    res.json({ categories: rows });
  } catch (err) {
    console.error('Get categories error:', err);
    res.status(500).json({ error: 'Failed to load categories.' });
  }
});

// POST /api/categories (Admin)
router.post('/', authenticate, requireAdmin, async (req, res) => {
  try {
    const name = sanitizeString(req.body.name, 100);
    const description = sanitizeString(req.body.description, 255);
    const slug = toSlug(req.body.slug || name);

    if (name.length < 2 || !slug) {
      return res.status(400).json({ error: 'Category name must be at least 2 characters.' });
    }

    const [existing] = await pool.query(
      'SELECT id FROM categories WHERE name = ? OR slug = ?',
      [name, slug]
    );
    if (existing.length > 0) {
      return res.status(409).json({ error: 'A category with this name already exists.' });
    }

    const [result] = await pool.query(
      'INSERT INTO categories (name, slug, description) VALUES (?, ?, ?)',
      [name, slug, description]
    );

    const [created] = await pool.query('SELECT * FROM categories WHERE id = ?', [result.insertId]);
    res.status(201).json({ message: 'Category created.', category: created[0] });
  } catch (err) {
    console.error('Create category error:', err);
    res.status(500).json({ error: 'Failed to create category.' });
  }
});

// PUT /api/categories/:id (Admin)
router.put('/:id', authenticate, requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const name = sanitizeString(req.body.name, 100);
    const description = sanitizeString(req.body.description, 255);
    const slug = toSlug(req.body.slug || name);

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid category ID.' });
    }
    if (name.length < 2 || !slug) {
      return res.status(400).json({ error: 'Category name must be at least 2 characters.' });
    }

    const [conflict] = await pool.query(
      'SELECT id FROM categories WHERE (name = ? OR slug = ?) AND id != ?',
      [name, slug, id]
    );
    if (conflict.length > 0) {
      return res.status(409).json({ error: 'Another category already uses this name.' });
    }

    const [result] = await pool.query(
      'UPDATE categories SET name = ?, slug = ?, description = ? WHERE id = ?',
      [name, slug, description, id]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Category not found.' });
    }

    const [updated] = await pool.query('SELECT * FROM categories WHERE id = ?', [id]);
    res.json({ message: 'Category updated.', category: updated[0] });
  } catch (err) {
    console.error('Update category error:', err);
    res.status(500).json({ error: 'Failed to update category.' });
  }
});

// DELETE /api/categories/:id (Admin)
router.delete('/:id', authenticate, requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid category ID.' });
    }

    const [result] = await pool.query('DELETE FROM categories WHERE id = ?', [id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Category not found.' });
    }

    res.json({ message: 'Category deleted.' });
  } catch (err) {
    console.error('Delete category error:', err);
    res.status(500).json({ error: 'Failed to delete category.' });
  }
});

module.exports = router;
