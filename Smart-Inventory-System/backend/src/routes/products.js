const express = require('express');
const pool = require('../config/db');
const {
  cacheGet,
  cacheSet,
  cacheClear
} = require('../config/redis');
const asyncHandler = require('../utils/asyncHandler');

const router = express.Router();

// Base product query
const PRODUCT_SELECT = `
  SELECT p.*, s.name AS supplier_name,
    CASE
      WHEN p.quantity = 0 THEN 'out_of_stock'
      WHEN p.quantity <= p.reorder_level THEN 'low_stock'
      ELSE 'in_stock'
    END AS status
  FROM products p
  LEFT JOIN suppliers s ON s.id = p.supplier_id
`;

// Validate product ID
function validId(id) {
  return /^[1-9]\d*$/.test(String(id));
}

// Validate product details
function validate(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return 'Invalid product details';
  }

  const name = typeof body.name === 'string'
    ? body.name.trim()
    : '';

  const sku = typeof body.sku === 'string'
    ? body.sku.trim()
    : '';

  if (!name) return 'Product name is required';
  if (!sku) return 'SKU is required';

  const price = Number(body.price);
  const quantity = Number(body.quantity);
  const reorder = Number(body.reorder_level);

  if (
    body.price === '' ||
    body.price === null ||
    body.price === undefined ||
    !Number.isFinite(price) ||
    price < 0
  ) {
    return 'Price must be 0 or more';
  }

  if (
    body.quantity === '' ||
    body.quantity === null ||
    body.quantity === undefined ||
    !Number.isSafeInteger(quantity) ||
    quantity < 0
  ) {
    return 'Quantity must be a whole number, 0 or more';
  }

  if (
    body.reorder_level === '' ||
    body.reorder_level === null ||
    body.reorder_level === undefined ||
    !Number.isSafeInteger(reorder) ||
    reorder < 0
  ) {
    return 'Reorder level must be a whole number, 0 or more';
  }

  if (
    body.supplier_id !== undefined &&
    body.supplier_id !== null &&
    body.supplier_id !== ''
  ) {
    if (!validId(body.supplier_id)) {
      return 'Invalid supplier ID';
    }
  }

  if (
    body.category !== undefined &&
    body.category !== null &&
    typeof body.category !== 'string'
  ) {
    return 'Invalid category';
  }

  return null;
}

// GET /api/products
router.get('/', asyncHandler(async (req, res) => {
  const { search, status, category, supplier_id } = req.query;

  if (search !== undefined && typeof search !== 'string') {
    return res.status(400).json({ error: 'Invalid search value' });
  }

  if (category !== undefined && typeof category !== 'string') {
    return res.status(400).json({ error: 'Invalid category' });
  }

  if (status && !['in_stock', 'low_stock', 'out_of_stock'].includes(status)) {
    return res.status(400).json({ error: 'Invalid stock status' });
  }

  if (supplier_id && !validId(supplier_id)) {
    return res.status(400).json({ error: 'Invalid supplier ID' });
  }

  const cacheKey = `cache:products:${JSON.stringify(req.query)}`;
  const cached = await cacheGet(cacheKey);

  if (cached !== null) {
    res.set('X-Cache', 'HIT');
    return res.json(cached);
  }

  const where = [];
  const params = [];

  if (search) {
    params.push(`%${search}%`);
    where.push(
      `(t.name ILIKE $${params.length} OR t.sku ILIKE $${params.length})`
    );
  }

  if (status) {
    params.push(status);
    where.push(`t.status = $${params.length}`);
  }

  if (category) {
    params.push(category);
    where.push(`t.category = $${params.length}`);
  }

  if (supplier_id) {
    params.push(Number(supplier_id));
    where.push(`t.supplier_id = $${params.length}`);
  }

  const sql = `
    SELECT t.*
    FROM (${PRODUCT_SELECT}) t
    ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
    ORDER BY t.id DESC
  `;

  const { rows } = await pool.query(sql, params);

  await cacheSet(cacheKey, rows, 60);

  res.set('X-Cache', 'MISS');
  res.json(rows);
}));

// GET /api/products/categories
router.get('/categories', asyncHandler(async (req, res) => {
  const { rows } = await pool.query(`
    SELECT DISTINCT category
    FROM products
    WHERE category IS NOT NULL AND category <> ''
    ORDER BY category
  `);

  res.json(rows.map(row => row.category));
}));

// GET /api/products/:id
router.get('/:id', asyncHandler(async (req, res) => {
  if (!validId(req.params.id)) {
    return res.status(400).json({ error: 'Invalid product ID' });
  }

  const { rows } = await pool.query(
    `${PRODUCT_SELECT} WHERE p.id = $1`,
    [req.params.id]
  );

  if (!rows.length) {
    return res.status(404).json({ error: 'Product not found' });
  }

  res.json(rows[0]);
}));

// POST /api/products
router.post('/', asyncHandler(async (req, res) => {
  const error = validate(req.body);

  if (error) {
    return res.status(400).json({ error });
  }

  const b = req.body;

  try {
    const { rows } = await pool.query(
      `INSERT INTO products
       (name, sku, category, price, quantity, reorder_level, supplier_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7)
       RETURNING *`,
      [
        b.name.trim(),
        b.sku.trim(),
        b.category?.trim() || null,
        Number(b.price),
        Number(b.quantity),
        Number(b.reorder_level),
        b.supplier_id || null
      ]
    );

    await cacheClear();

    res.status(201).json(rows[0]);

  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ error: 'SKU already exists' });
    }
    throw err;
  }
}));

// PUT /api/products/:id
router.put('/:id', asyncHandler(async (req, res) => {
  if (!validId(req.params.id)) {
    return res.status(400).json({ error: 'Invalid product ID' });
  }

  const error = validate(req.body);

  if (error) {
    return res.status(400).json({ error });
  }

  const b = req.body;

  try {
    const { rows } = await pool.query(
      `UPDATE products
       SET name=$1, sku=$2, category=$3, price=$4,
           quantity=$5, reorder_level=$6, supplier_id=$7,
           updated_at=NOW()
       WHERE id=$8
       RETURNING *`,
      [
        b.name.trim(),
        b.sku.trim(),
        b.category?.trim() || null,
        Number(b.price),
        Number(b.quantity),
        Number(b.reorder_level),
        b.supplier_id || null,
        req.params.id
      ]
    );

    if (!rows.length) {
      return res.status(404).json({ error: 'Product not found' });
    }

    await cacheClear();

    res.json(rows[0]);

  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ error: 'SKU already exists' });
    }
    throw err;
  }
}));

// PATCH /api/products/:id/stock
router.patch('/:id/stock', asyncHandler(async (req, res) => {
  if (!validId(req.params.id)) {
    return res.status(400).json({ error: 'Invalid product ID' });
  }

  if (!req.body || typeof req.body !== 'object') {
    return res.status(400).json({ error: 'Invalid request body' });
  }

  const { action } = req.body;
  const amount = Number(req.body.quantity);

  if (!['add', 'remove', 'set', 'sale'].includes(action)) {
    return res.status(400).json({ error: 'Invalid action' });
  }

  if (
    req.body.quantity === '' ||
    req.body.quantity === null ||
    req.body.quantity === undefined ||
    !Number.isSafeInteger(amount) ||
    amount < (action === 'set' ? 0 : 1)
  ) {
    return res.status(400).json({
      error: 'Quantity must be a valid whole number'
    });
  }

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const found = await client.query(
      'SELECT quantity FROM products WHERE id=$1 FOR UPDATE',
      [req.params.id]
    );

    if (!found.rows.length) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Product not found' });
    }

    let qty = found.rows[0].quantity;

    if (action === 'add') {
      qty += amount;
    } else if (action === 'set') {
      qty = amount;
    } else {
      if (amount > qty) {
        await client.query('ROLLBACK');
        return res.status(400).json({
          error: `Only ${qty} units in stock`
        });
      }

      qty -= amount;
    }

    const updated = await client.query(
      `UPDATE products
       SET quantity=$1, updated_at=NOW()
       WHERE id=$2
       RETURNING *`,
      [qty, req.params.id]
    );

    if (action === 'sale') {
      await client.query(
        'INSERT INTO sales (product_id, quantity) VALUES ($1,$2)',
        [req.params.id, amount]
      );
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

// DELETE /api/products/:id
router.delete('/:id', asyncHandler(async (req, res) => {
  if (!validId(req.params.id)) {
    return res.status(400).json({ error: 'Invalid product ID' });
  }

  const { rowCount } = await pool.query(
    'DELETE FROM products WHERE id=$1',
    [req.params.id]
  );

  if (!rowCount) {
    return res.status(404).json({ error: 'Product not found' });
  }

  await cacheClear();

  res.json({ message: 'Product deleted' });
}));

module.exports = router;
