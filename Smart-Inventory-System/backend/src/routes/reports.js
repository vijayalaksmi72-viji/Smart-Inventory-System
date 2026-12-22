const express = require('express');
const pool = require('../config/db');
const asyncHandler = require('../utils/asyncHandler');
const { sendCsv } = require('../utils/csv');

const router = express.Router();

const INVENTORY_SQL = `
  SELECT p.id, p.name, p.sku, COALESCE(p.category,'') AS category, p.price, p.quantity,
         p.reorder_level, COALESCE(s.name,'') AS supplier,
         ROUND((p.quantity * p.price)::numeric, 2) AS stock_value,
         CASE WHEN p.quantity = 0 THEN 'Out of stock'
              WHEN p.quantity <= p.reorder_level THEN 'Low stock'
              ELSE 'In stock' END AS status
  FROM products p LEFT JOIN suppliers s ON s.id = p.supplier_id
  ORDER BY p.name`;

const SUPPLIER_SQL = `
  SELECT s.id, s.name, COALESCE(s.contact_person,'') AS contact_person, COALESCE(s.email,'') AS email,
         COALESCE(s.phone,'') AS phone, COALESCE(s.address,'') AS address,
         COUNT(p.id) AS products_supplied,
         COALESCE(SUM(p.quantity),0) AS units_in_stock,
         COALESCE(ROUND(SUM(p.quantity * p.price)::numeric, 2),0) AS stock_value
  FROM suppliers s LEFT JOIN products p ON p.supplier_id = s.id
  GROUP BY s.id ORDER BY s.name`;

const INVENTORY_COLUMNS = [
  { key: 'sku', label: 'SKU' }, { key: 'name', label: 'Product' }, { key: 'category', label: 'Category' },
  { key: 'price', label: 'Price' }, { key: 'quantity', label: 'Quantity' },
  { key: 'reorder_level', label: 'Reorder Level' }, { key: 'supplier', label: 'Supplier' },
  { key: 'stock_value', label: 'Stock Value' }, { key: 'status', label: 'Status' },
];

const SUPPLIER_COLUMNS = [
  { key: 'name', label: 'Supplier' }, { key: 'contact_person', label: 'Contact Person' },
  { key: 'email', label: 'Email' }, { key: 'phone', label: 'Phone' }, { key: 'address', label: 'Address' },
  { key: 'products_supplied', label: 'Products Supplied' }, { key: 'units_in_stock', label: 'Units In Stock' },
  { key: 'stock_value', label: 'Stock Value' },
];

const stamp = () => new Date().toISOString().slice(0, 10);

router.get('/inventory', asyncHandler(async (req, res) => {
  const { rows } = await pool.query(INVENTORY_SQL);
  res.json({ columns: INVENTORY_COLUMNS, rows });
}));
router.get('/inventory/csv', asyncHandler(async (req, res) => {
  const { rows } = await pool.query(INVENTORY_SQL);
  sendCsv(res, `inventory-report-${stamp()}.csv`, INVENTORY_COLUMNS, rows);
}));

router.get('/suppliers', asyncHandler(async (req, res) => {
  const { rows } = await pool.query(SUPPLIER_SQL);
  res.json({ columns: SUPPLIER_COLUMNS, rows });
}));
router.get('/suppliers/csv', asyncHandler(async (req, res) => {
  const { rows } = await pool.query(SUPPLIER_SQL);
  sendCsv(res, `supplier-report-${stamp()}.csv`, SUPPLIER_COLUMNS, rows);
}));

module.exports = router;
