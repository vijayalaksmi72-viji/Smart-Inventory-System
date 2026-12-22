const express = require('express');
const pool = require('../config/db');
const { cacheGet, cacheSet } = require('../config/redis');
const asyncHandler = require('../utils/asyncHandler');

const router = express.Router();

// GET /api/dashboard  -> everything the dashboard page needs in ONE request
router.get('/', asyncHandler(async (req, res) => {
  const cached = await cacheGet('cache:dashboard');
  if (cached) { res.set('X-Cache', 'HIT'); return res.json(cached); }

  const [totals, suppliers, byCategory, topSelling, salesTrend, alerts] = await Promise.all([
    pool.query(`SELECT COUNT(*) AS total_products,
                       COALESCE(SUM(quantity),0) AS available_stock,
                       COUNT(*) FILTER (WHERE quantity > 0 AND quantity <= reorder_level) AS low_stock,
                       COUNT(*) FILTER (WHERE quantity = 0) AS out_of_stock,
                       COALESCE(SUM(quantity * price),0) AS inventory_value
                FROM products`),
    pool.query('SELECT COUNT(*) AS total FROM suppliers'),
    pool.query(`SELECT COALESCE(category,'Uncategorised') AS category, SUM(quantity) AS stock
                FROM products GROUP BY 1 ORDER BY stock DESC`),
    pool.query(`SELECT p.name, SUM(s.quantity) AS sold
                FROM sales s JOIN products p ON p.id = s.product_id
                WHERE s.sale_date > CURRENT_DATE - 30
                GROUP BY p.name ORDER BY sold DESC LIMIT 5`),
    pool.query(`SELECT sale_date AS date, SUM(quantity) AS units
                FROM sales WHERE sale_date > CURRENT_DATE - 30
                GROUP BY sale_date ORDER BY sale_date`),
    pool.query(`SELECT id, name, sku, quantity, reorder_level,
                  CASE WHEN quantity = 0 THEN 'out_of_stock' ELSE 'low_stock' END AS status
                FROM products WHERE quantity <= reorder_level
                ORDER BY quantity ASC, name LIMIT 8`),
  ]);

  const t = totals.rows[0];
  const data = {
    totalProducts: t.total_products,
    availableStock: t.available_stock,
    lowStock: t.low_stock,
    outOfStock: t.out_of_stock,
    inventoryValue: t.inventory_value,
    totalSuppliers: suppliers.rows[0].total,
    byCategory: byCategory.rows,
    topSelling: topSelling.rows,
    salesTrend: salesTrend.rows,
    alerts: alerts.rows,
  };
  await cacheSet('cache:dashboard', data, 30);
  res.set('X-Cache', 'MISS');
  res.json(data);
}));

module.exports = router;
