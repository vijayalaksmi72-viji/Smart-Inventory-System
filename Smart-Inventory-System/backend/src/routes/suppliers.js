const express = require('express');
const pool = require('../config/db');
const { cacheGet, cacheSet, cacheClear } = require('../config/redis');
const asyncHandler = require('../utils/asyncHandler');

const router = express.Router();

const SUPPLIER_SELECT = `
  SELECT s.*, COUNT(p.id) AS product_count
  FROM suppliers s
  LEFT JOIN products p ON p.supplier_id = s.id`;

function validate(b) {
  if (!(b.name || '').trim()) return 'Supplier name is required';
  if (b.email && !/^\S+@\S+\.\S+$/.test(b.email)) return 'Email address is not valid';
  return null;
}

router.get('/', asyncHandler(async (req, res) => {
  const cached = await cacheGet('cache:suppliers');
  if (cached) { res.set('X-Cache', 'HIT'); return res.json(cached); }
  const { rows } = await pool.query(`${SUPPLIER_SELECT} GROUP BY s.id ORDER BY s.name`);
  await cacheSet('cache:suppliers', rows, 60);
  res.set('X-Cache', 'MISS');
  res.json(rows);
}));

router.post('/', asyncHandler(async (req, res) => {
  const error = validate(req.body);
  if (error) return res.status(400).json({ error });
  const b = req.body;
  const { rows } = await pool.query(
    `INSERT INTO suppliers (name, contact_person, email, phone, address)
     VALUES ($1,$2,$3,$4,$5) RETURNING *`,
    [b.name.trim(), b.contact_person || null, b.email || null, b.phone || null, b.address || null]);
  await cacheClear();
  res.status(201).json(rows[0]);
}));

router.put('/:id', asyncHandler(async (req, res) => {
  const error = validate(req.body);
  if (error) return res.status(400).json({ error });
  const b = req.body;
  const { rows } = await pool.query(
    `UPDATE suppliers SET name=$1, contact_person=$2, email=$3, phone=$4, address=$5
     WHERE id=$6 RETURNING *`,
    [b.name.trim(), b.contact_person || null, b.email || null, b.phone || null, b.address || null, req.params.id]);
  if (!rows.length) return res.status(404).json({ error: 'Supplier not found' });
  await cacheClear();
  res.json(rows[0]);
}));

// Products of a deleted supplier are kept (their supplier becomes empty).
router.delete('/:id', asyncHandler(async (req, res) => {
  const { rowCount } = await pool.query('DELETE FROM suppliers WHERE id=$1', [req.params.id]);
  if (!rowCount) return res.status(404).json({ error: 'Supplier not found' });
  await cacheClear();
  res.json({ message: 'Supplier deleted' });
}));

module.exports = router;
