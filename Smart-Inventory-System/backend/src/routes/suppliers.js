
const express = require('express');
const pool = require('../config/db');
const {
  cacheGet,
  cacheSet,
  cacheClear
} = require('../config/redis');
const asyncHandler = require('../utils/asyncHandler');

const router = express.Router();

const SUPPLIER_SELECT = `
  SELECT s.*, COUNT(p.id) AS product_count
  FROM suppliers s
  LEFT JOIN products p ON p.supplier_id = s.id
`;

function validId(id) {
  return /^[1-9]\d*$/.test(String(id));
}

function validate(b) {
  if (!b || typeof b !== 'object' || Array.isArray(b)) {
    return 'Invalid supplier details';
  }

  const name = typeof b.name === 'string'
    ? b.name.trim()
    : '';

  if (!name) {
    return 'Supplier name is required';
  }

  if (
    b.email !== undefined &&
    b.email !== null &&
    b.email !== ''
  ) {
    if (
      typeof b.email !== 'string' ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(b.email.trim())
    ) {
      return 'Email address is not valid';
    }
  }

  for (const field of ['contact_person', 'phone', 'address']) {
    if (
      b[field] !== undefined &&
      b[field] !== null &&
      typeof b[field] !== 'string'
    ) {
      return `Invalid ${field}`;
    }
  }

  return null;
}

// GET /api/suppliers
router.get('/', asyncHandler(async (req, res) => {
  const cached = await cacheGet('cache:suppliers');

  if (cached !== null) {
    res.set('X-Cache', 'HIT');
    return res.json(cached);
  }

  const { rows } = await pool.query(
    `${SUPPLIER_SELECT}
     GROUP BY s.id
     ORDER BY s.name`
  );

  await cacheSet('cache:suppliers', rows, 60);

  res.set('X-Cache', 'MISS');
  res.json(rows);
}));

// POST /api/suppliers
router.post('/', asyncHandler(async (req, res) => {
  const error = validate(req.body);

  if (error) {
    return res.status(400).json({ error });
  }

  const b = req.body;

  const { rows } = await pool.query(
    `INSERT INTO suppliers
     (name, contact_person, email, phone, address)
     VALUES ($1,$2,$3,$4,$5)
     RETURNING *`,
    [
      b.name.trim(),
      b.contact_person?.trim() || null,
      b.email?.trim() || null,
      b.phone?.trim() || null,
      b.address?.trim() || null
    ]
  );

  await cacheClear();

  res.status(201).json(rows[0]);
}));

// PUT /api/suppliers/:id
router.put('/:id', asyncHandler(async (req, res) => {
  if (!validId(req.params.id)) {
    return res.status(400).json({ error: 'Invalid supplier ID' });
  }

  const error = validate(req.body);

  if (error) {
    return res.status(400).json({ error });
  }

  const b = req.body;

  const { rows } = await pool.query(
    `UPDATE suppliers
     SET name=$1, contact_person=$2, email=$3,
         phone=$4, address=$5
     WHERE id=$6
     RETURNING *`,
    [
      b.name.trim(),
      b.contact_person?.trim() || null,
      b.email?.trim() || null,
      b.phone?.trim() || null,
      b.address?.trim() || null,
      req.params.id
    ]
  );

  if (!rows.length) {
    return res.status(404).json({ error: 'Supplier not found' });
  }

  await cacheClear();

  res.json(rows[0]);
}));

// DELETE /api/suppliers/:id
router.delete('/:id', asyncHandler(async (req, res) => {
  if (!validId(req.params.id)) {
    return res.status(400).json({ error: 'Invalid supplier ID' });
  }

  const { rowCount } = await pool.query(
    'DELETE FROM suppliers WHERE id=$1',
    [req.params.id]
  );

  if (!rowCount) {
    return res.status(404).json({ error: 'Supplier not found' });
  }

  await cacheClear();

  res.json({ message: 'Supplier deleted' });
}));

module.exports = router;
