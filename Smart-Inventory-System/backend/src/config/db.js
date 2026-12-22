require('dotenv').config();
const { Pool, types } = require('pg');

// PostgreSQL returns NUMERIC (1700) and COUNT/SUM bigint (20) as strings.
// These two lines convert them to normal JavaScript numbers.
types.setTypeParser(1700, (v) => parseFloat(v));
types.setTypeParser(20, (v) => parseInt(v, 10));
// Return DATE columns (1082) as plain 'YYYY-MM-DD' text (avoids timezone shifts).
types.setTypeParser(1082, (v) => v);

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT) || 5432,
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'postgres',
  database: process.env.DB_NAME || 'smart_inventory',
});

module.exports = pool;
