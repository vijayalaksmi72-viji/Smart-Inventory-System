// Run with:  npm run db:setup
// Creates the tables and loads the sample data using the DB_* values in .env.
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { Client } = require('pg');

(async () => {
  const config = {
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 5432,
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || 'postgres',
  };
  const dbName = process.env.DB_NAME || 'smart_inventory';

  // 1) Create the database if it does not exist yet
  const admin = new Client({ ...config, database: 'postgres' });
  await admin.connect();
  const exists = await admin.query('SELECT 1 FROM pg_database WHERE datname=$1', [dbName]);
  if (!exists.rowCount) {
    await admin.query(`CREATE DATABASE "${dbName}"`);
    console.log(`✅ Created database "${dbName}"`);
  }
  await admin.end();

  // 2) Run schema.sql and seed.sql
  const db = new Client({ ...config, database: dbName });
  await db.connect();
  for (const file of ['schema.sql', 'seed.sql']) {
    const sql = fs.readFileSync(path.join(__dirname, '../../../database', file), 'utf8');
    await db.query(sql);
    console.log(`✅ Ran ${file}`);
  }
  await db.end();
  console.log('🎉 Database is ready!');
})().catch((err) => {
  console.error('❌ Setup failed:', err.message);
  process.exit(1);
});
