const express = require('express');
const pool = require('../config/db');
const { cacheGet, cacheSet, cacheClear } = require('../config/redis');
const asyncHandler = require('../utils/asyncHandler');

const router = express.Router();

// Base query: adds supplier name and a computed stock "status" to every product.
const PRODUCT_SELECT = `
  SELECT p.*, s.name AS supplier_name,
    CASE WHEN p.quantity = 0 THEN 'out_of_stock'
         WHEN p.quantity <= p.reorder_level THEN 'low_stock'
         ELSE 'in_stock' END AS status
  FROM products p
  LEFT JOIN suppliers s ON s.id = p.supplier_id`;

function validate(body) {
  const name = (body.name || '').trim();
  const sku = (body.sku || '').trim();
  if (!name) return 'Product name is required';
  if (!sku) return 'SKU is required';
  if (Number(body.price) < 0 || Number.isNaN(Number(body.price))) return 'Price must be 0 or more';
  if (!Number.isInteger(Number(body.quantity)) || Number(body.quantity) < 0) return 'Quantity must be a whole number, 0 or more';
  if (!Number.isInteger(Number(body.reorder_level)) || Number(body.reorder_level) < 0) return 'Reorder level must be a whole number, 0 or more';
  return null;
}

// GET /api/products?search=&status=low_stock&category=&supplier_id=
router.get('/', asyncHandler(async (req, res) => {
  const cacheKey = `cache:products:${JSON.stringify(req.query)}`;
  const cached = await cacheGet(cacheKey);
  if (cached) { res.set('X-Cache', 'HIT'); return res.json(cached); }

  const { search, status, category, supplier_id } = req.query;
  const where = [];
  const params = [];
  if (search) {
    params.push(`%${search}%`);
    where.push(`(t.name ILIKE $${params.length} OR t.sku ILIKE $${params.length})`);
  }
  if (status) { params.push(status); where.push(`t.status = $${params.length}`); }
  if (category) { params.push(category); where.push(`t.category = $${params.length}`); }
  if (supplier_id) { params.push(Number(supplier_id)); where.push(`t.supplier_id = $${params.length}`); }

  const sql = `SELECT t.* FROM (${PRODUCT_SELECT}) t
               ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
               ORDER BY t.id DESC`;
  const { rows } = await pool.query(sql, params);
  await cacheSet(cacheKey, rows, 60);
  res.set('X-Cache', 'MISS');
  res.json(rows);
}));

// GET /api/products/categories  -> list of distinct categories (for the filter)
router.get('/categories', asyncHandler(async (req, res) => {
  const { rows } = await pool.query(
    "SELECT DISTINCT category FROM products WHERE category IS NOT NULL AND category <> '' ORDER BY category");
  res.json(rows.map((r) => r.category));
}));

router.get('/:id', asyncHandler(async (req, res) => {
  const { rows } = await pool.query(`${PRODUCT_SELECT} WHERE p.id = $1`, [req.params.id]);
  if (!rows.length) return res.status(404).json({ error: 'Product not found' });
  res.json(rows[0]);
}));

// POST /api/products  -> add a product
router.post('/', asyncHandler(async (req, res) => {
  const error = validate(req.body);
  if (error) return res.status(400).json({ error });
  const b = req.body;
  try {
    const { rows } = await pool.query(
      `INSERT INTO products (name, sku, category, price, quantity, reorder_level, supplier_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
      [b.name.trim(), b.sku.trim(), b.category || null, b.price, b.quantity, b.reorder_level, b.supplier_id || null]);
    await cacheClear();
    res.status(201).json(rows[0]);
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ error: `SKU "${b.sku}" already exists` });
    throw err;
  }
}));

// PUT /api/products/:id  -> edit a product
router.put('/:id', asyncHandler(async (req, res) => {
  const error = validate(req.body);
  if (error) return res.status(400).json({ error });
  const b = req.body;
  try {
    const { rows } = await pool.query(
      `UPDATE products SET name=$1, sku=$2, category=$3, price=$4, quantity=$5,
              reorder_level=$6, supplier_id=$7, updated_at=NOW()
       WHERE id=$8 RETURNING *`,
      [b.name.trim(), b.sku.trim(), b.category || null, b.price, b.quantity, b.reorder_level, b.supplier_id || null, req.params.id]);
    if (!rows.length) return res.status(404).json({ error: 'Product not found' });
    await cacheClear();
    res.json(rows[0]);
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ error: `SKU "${b.sku}" already exists` });
    throw err;
  }
}));

// PATCH /api/products/:id/stock  -> update stock
// body: { action: 'add' | 'remove' | 'set' | 'sale', quantity: 10 }
router.patch('/:id/stock', asyncHandler(async (req, res) => {
  const { action } = req.body;
  const amount = Number(req.body.quantity);
  if (!['add', 'remove', 'set', 'sale'].includes(action)) return res.status(400).json({ error: 'Invalid action' });
  if (!Number.isInteger(amount) || amount < (action === 'set' ? 0 : 1)) {
    return res.status(400).json({ error: 'Quantity must be a valid whole number' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    // FOR UPDATE locks the row so two people cannot change the same stock at once.
    const found = await client.query('SELECT quantity FROM products WHERE id=$1 FOR UPDATE', [req.params.id]);
    if (!found.rows.length) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Product not found' });
    }
    let qty = found.rows[0].quantity;
    if (action === 'add') qty += amount;
    else if (action === 'set') qty = amount;
    else {
      if (amount > qty) {
        await client.query('ROLLBACK');
        return res.status(400).json({ error: `Only ${qty} units in stock` });
      }
      qty -= amount;
    }
    const updated = await client.query(
      'UPDATE products SET quantity=$1, updated_at=NOW() WHERE id=$2 RETURNING *', [qty, req.params.id]);
    if (action === 'sale') {
      await client.query('INSERT INTO sales (product_id, quantity) VALUES ($1,$2)', [req.params.id, amount]);
    }
    await client.query('COMMIT');
    await cacheClear();
    res.json(updated.rows[0]);
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}));

router.delete('/:id', asyncHandler(async (req, res) => {
  const { rowCount } = await pool.query('DELETE FROM products WHERE id=$1', [req.params.id]);
  if (!rowCount) return res.status(404).json({ error: 'Product not found' });
  await cacheClear();
  res.json({ message: 'Product deleted' });
}));

module.exports = router;
