require('dotenv').config();
const Redis = require('ioredis');

/*
  Redis is used as a CACHE (a fast memory store) for expensive queries such as
  the dashboard. If Redis is not running, the app still works - it simply
  reads from PostgreSQL every time.
*/
const client = new Redis({
  host: process.env.REDIS_HOST || 'localhost',
  port: Number(process.env.REDIS_PORT) || 6379,
  lazyConnect: true,
  maxRetriesPerRequest: 1,
  retryStrategy: (times) => Math.min(times * 2000, 10000),
});

let ready = false;
let warned = false;

client.on('ready', () => {
  ready = true;
  warned = false;
  console.log('✅ Redis connected (caching enabled)');
});
client.on('end', () => { ready = false; });
client.on('error', () => {
  ready = false;
  if (!warned) {
    warned = true;
    console.warn('⚠️  Redis is not running - the app works, but without caching.');
  }
});

client.connect().catch(() => {});

async function cacheGet(key) {
  if (!ready) return null;
  try {
    const value = await client.get(key);
    return value ? JSON.parse(value) : null;
  } catch {
    return null;
  }
}

async function cacheSet(key, value, ttlSeconds = 60) {
  if (!ready) return;
  try {
    await client.set(key, JSON.stringify(value), 'EX', ttlSeconds);
  } catch { /* ignore cache errors */ }
}

// Delete every cached item. Called after any change to products/suppliers/sales.
async function cacheClear() {
  if (!ready) return;
  try {
    const keys = await client.keys('cache:*');
    if (keys.length) await client.del(keys);
  } catch { /* ignore cache errors */ }
}

module.exports = { cacheGet, cacheSet, cacheClear, isReady: () => ready };
