require('dotenv').config();
const express = require('express');
const cors = require('cors');
const pool = require('./config/db');
const { isReady } = require('./config/redis');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors({ origin: process.env.CORS_ORIGIN || 'http://localhost:3000', exposedHeaders: ['Content-Disposition', 'X-Cache'] }));
app.use(express.json());

// Simple request logger
app.use((req, res, next) => {
  console.log(`${new Date().toLocaleTimeString()}  ${req.method} ${req.originalUrl}`);
  next();
});

app.get('/api/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', database: 'connected', redis: isReady() ? 'connected' : 'not running' });
  } catch (err) {
    res.status(500).json({ status: 'error', database: 'disconnected', message: err.message });
  }
});

app.use('/api/dashboard', require('./routes/dashboard'));
app.use('/api/products', require('./routes/products'));
app.use('/api/suppliers', require('./routes/suppliers'));
app.use('/api/forecast', require('./routes/forecast'));
app.use('/api/reports', require('./routes/reports'));

app.use((req, res) => res.status(404).json({ error: 'Route not found' }));

// Central error handler - any error thrown in a route ends up here.
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error('❌', err.message);
  res.status(500).json({ error: 'Something went wrong on the server' });
});

app.listen(PORT, async () => {
  console.log(`🚀 API running on http://localhost:${PORT}`);
  try {
    await pool.query('SELECT 1');
    console.log('✅ PostgreSQL connected');
  } catch (err) {
    console.error('❌ Cannot connect to PostgreSQL:', err.message);
    console.error('   Check the DB_* values in backend/.env and that PostgreSQL is running.');
  }
});
