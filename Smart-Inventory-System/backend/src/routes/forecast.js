const express = require('express');
const pool = require('../config/db');
const { cacheGet, cacheSet } = require('../config/redis');
const asyncHandler = require('../utils/asyncHandler');
const { forecastWeeks } = require('../utils/forecast');

const router = express.Router();
const HISTORY_WEEKS = 12;

// Weekly sales per product for the last 12 weeks.  weekly[11] = most recent week.
async function loadWeeklySales(productId) {
  const params = [];
  let filter = '';
  if (productId) { params.push(productId); filter = 'AND product_id = $1'; }
  const { rows } = await pool.query(
    `SELECT product_id, FLOOR((CURRENT_DATE - sale_date) / 7)::int AS wk, SUM(quantity) AS qty
     FROM sales
     WHERE sale_date > CURRENT_DATE - ${HISTORY_WEEKS * 7} ${filter}
     GROUP BY product_id, wk`, params);
  const map = new Map();
  rows.forEach((r) => {
    if (!map.has(r.product_id)) map.set(r.product_id, new Array(HISTORY_WEEKS).fill(0));
    map.get(r.product_id)[HISTORY_WEEKS - 1 - r.wk] = r.qty;
  });
  return map;
}

// GET /api/forecast?days=30  -> forecast for every product
router.get('/', asyncHandler(async (req, res) => {
  const days = Math.min(Math.max(parseInt(req.query.days, 10) || 30, 7), 90);
  const key = `cache:forecast:${days}`;
  const cached = await cacheGet(key);
  if (cached) { res.set('X-Cache', 'HIT'); return res.json(cached); }

  const products = (await pool.query(
    'SELECT id, name, sku, category, quantity, reorder_level FROM products ORDER BY name')).rows;
  const weeklyMap = await loadWeeklySales();
  const horizonWeeks = Math.ceil(days / 7);

  const result = products.map((p) => {
    const weekly = weeklyMap.get(p.id) || new Array(HISTORY_WEEKS).fill(0);
    const f = forecastWeeks(weekly, horizonWeeks);
    const perDay = f.predictions[0] / 7;
    const predictedDemand = Math.round(perDay * days);
    const daysOfStock = perDay > 0 ? Math.floor(p.quantity / perDay) : null;
    // Suggest enough stock to cover the demand and still keep the reorder level.
    const suggestedReorder = Math.max(0, Math.ceil(predictedDemand + p.reorder_level - p.quantity));
    return {
      ...p,
      last30DaysSales: weekly.slice(-4).reduce((a, b) => a + b, 0),
      avgWeeklySales: Math.round((weekly.reduce((a, b) => a + b, 0) / HISTORY_WEEKS) * 10) / 10,
      predictedDemand,
      trend: f.trend,
      daysOfStock,
      suggestedReorder,
    };
  });

  const payload = { days, products: result };
  await cacheSet(key, payload, 120);
  res.set('X-Cache', 'MISS');
  res.json(payload);
}));

// GET /api/forecast/:id  -> weekly history + next 4 weeks (for the chart)
router.get('/:id', asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id, 10);
  const found = await pool.query('SELECT id, name, sku FROM products WHERE id=$1', [id]);
  if (!found.rows.length) return res.status(404).json({ error: 'Product not found' });

  const weekly = (await loadWeeklySales(id)).get(id) || new Array(HISTORY_WEEKS).fill(0);
  const f = forecastWeeks(weekly, 4);

  const today = new Date();
  const weekLabel = (offsetWeeks) => {
    const d = new Date(today);
    d.setDate(d.getDate() + offsetWeeks * 7);
    return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
  };

  const series = [
    ...weekly.map((units, i) => ({ week: weekLabel(i - (HISTORY_WEEKS - 1)), actual: units, forecast: null })),
    ...f.predictions.map((units, i) => ({ week: weekLabel(i + 1), actual: null, forecast: units })),
  ];
  // Connect the two lines on the chart.
  series[HISTORY_WEEKS - 1].forecast = series[HISTORY_WEEKS - 1].actual;

  res.json({ product: found.rows[0], trend: f.trend, series });
}));

module.exports = router;
